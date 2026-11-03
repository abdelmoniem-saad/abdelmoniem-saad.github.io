import argparse
import hashlib
import json
import math
import os
import re
import sys
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

import yaml


EMBEDDING_MODEL = "@cf/qwen/qwen3-embedding-0.6b"
QUERY_INSTRUCTION = "Given a web search query, retrieve relevant passages that answer the query"
CONTENT_DIRECTORY = Path(__file__).resolve().parent.parent / "content"
INDEX_PATH = Path(__file__).resolve().parent / "knowledge.json"


def read_chunks(content_directory):
    content_root = Path(content_directory).resolve()
    if not content_root.is_dir():
        raise ValueError("Content directory does not exist")
    chunks = []
    for source_path in sorted(content_root.rglob("*.md")):
        source = source_path.relative_to(content_root).as_posix()
        if source_path.is_symlink() or not source_path.resolve().is_relative_to(content_root):
            raise ValueError(f"{source}: linked content is not supported")
        lines = source_path.read_text(encoding="utf-8-sig").splitlines()
        if not lines or lines[0] != "---" or "---" not in lines[1:]:
            raise ValueError(f"{source}: YAML frontmatter is required")
        boundary = lines.index("---", 1)
        try:
            frontmatter = "\n".join(lines[1:boundary])
            mapping = yaml.compose(frontmatter, Loader=yaml.SafeLoader)
            if isinstance(mapping, yaml.MappingNode):
                keys = [key.value for key, value in mapping.value if isinstance(key, yaml.ScalarNode)]
                if len(keys) != len(mapping.value) or len(set(keys)) != len(keys):
                    raise ValueError(f"{source}: frontmatter keys must be unique text fields")
            metadata = yaml.safe_load(frontmatter)
        except yaml.YAMLError:
            raise ValueError(f"{source}: invalid YAML frontmatter") from None
        if not isinstance(metadata, dict):
            raise ValueError(f"{source}: frontmatter must be a mapping")
        if metadata.get("type") not in ("project", "experience", "education", "interest", "skill"):
            raise ValueError(f"{source}: invalid content type")
        if type(metadata.get("on_resume")) is not bool:
            raise ValueError(f"{source}: on_resume must be true or false")
        if metadata.get("tier") not in ("primary", "supplementary"):
            raise ValueError(f"{source}: tier must be primary or supplementary")
        proficiency = metadata.get("proficiency", "")
        if proficiency not in ("", "familiar", "proficient", "expert"):
            raise ValueError(f"{source}: invalid proficiency")
        if metadata["type"] == "skill" and not proficiency:
            raise ValueError(f"{source}: skill content needs proficiency")
        body = "\n".join(lines[boundary + 1:]).strip()
        if not body:
            raise ValueError(f"{source}: content is empty")
        sections = [body]
        if len(body.split()) > 600 or len(body.encode("utf-8")) > 6000:
            sections = []
            current_lines = []
            fence = ""
            for line in body.splitlines():
                marker = re.match(r"^ {0,3}(`{3,}|~{3,})(.*)$", line)
                if marker:
                    if not fence:
                        fence = marker[1]
                    elif marker[1][0] == fence[0] and len(marker[1]) >= len(fence) and not marker[2].strip():
                        fence = ""
                if not fence and re.match(r"^ {0,3}##(?:\s|$)", line):
                    sections.append("\n".join(current_lines).strip())
                    current_lines = []
                current_lines.append(line)
            sections.append("\n".join(current_lines).strip())
        for section in filter(None, sections):
            if len(section.split()) > 600 or len(section.encode("utf-8")) > 6000:
                raise ValueError(f"{source}: split long content with more second-level headings")
            chunks.append({
                "text": section,
                "metadata": {
                    "source": source,
                    "type": metadata["type"],
                    "on_resume": metadata["on_resume"],
                    "tier": metadata["tier"],
                    "proficiency": proficiency,
                },
            })
    return chunks


def content_digest(chunks):
    payload = json.dumps(chunks, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def normalize_vector(vector, dimensions=None):
    if not isinstance(vector, list) or not vector:
        raise ValueError("Embedding vector is empty or invalid")
    if dimensions is not None and len(vector) != dimensions:
        raise ValueError("Embedding dimensions do not match")
    if any(type(value) not in (int, float) or not math.isfinite(value) for value in vector):
        raise ValueError("Embedding values must be finite numbers")
    magnitude = math.hypot(*vector)
    if not math.isfinite(magnitude) or magnitude == 0:
        raise ValueError("Embedding magnitude is invalid")
    return [value / magnitude for value in vector]


def embed_texts(texts, mode):
    if mode not in ("documents", "queries"):
        raise ValueError("Embedding mode must be documents or queries")
    if not texts:
        return []
    if any(not isinstance(text, str) or not text.strip() or len(text.encode("utf-8")) > 6000 for text in texts):
        raise ValueError("Embedding input must contain text within the 6000-byte limit")
    if os.environ.get("CLOUDFLARE_WORKERS_PLAN") != "free":
        raise ValueError("Verify Workers Free, then set CLOUDFLARE_WORKERS_PLAN=free")
    account_id = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "")
    token = os.environ.get("CLOUDFLARE_API_TOKEN", "")
    if not re.fullmatch(r"[a-fA-F0-9]{32}", account_id) or not token.strip():
        raise ValueError("Set CLOUDFLARE_ACCOUNT_ID and a scoped CLOUDFLARE_API_TOKEN")
    embeddings = []
    dimensions = None
    for offset in range(0, len(texts), 16):
        batch = texts[offset:offset + 16]
        payload = {mode: batch}
        if mode == "queries":
            payload["instruction"] = QUERY_INSTRUCTION
        request = Request(
            f"https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/run/{EMBEDDING_MODEL}",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urlopen(request, timeout=60) as response:
                result = json.load(response)
        except HTTPError as error:
            status = error.code
            error.close()
            if status == 429:
                raise RuntimeError("Free AI quota or rate limit reached; no retry or paid fallback") from None
            raise RuntimeError(f"Embedding request failed with HTTP {status}") from None
        except (URLError, TimeoutError):
            raise RuntimeError("Embedding service could not be reached") from None
        except (json.JSONDecodeError, UnicodeDecodeError):
            raise RuntimeError("Embedding service returned invalid JSON") from None
        if not isinstance(result, dict) or result.get("success") is not True:
            raise RuntimeError("Embedding service did not return a successful result")
        output = result.get("result")
        vectors = output.get("data") if isinstance(output, dict) else None
        if not isinstance(vectors, list) or len(vectors) != len(batch):
            raise ValueError("Embedding response count does not match the input")
        for vector in vectors:
            normalized = normalize_vector(vector, dimensions)
            dimensions = len(normalized)
            embeddings.append(normalized)
    return embeddings


def build_index(content_directory, index_path=INDEX_PATH):
    chunks = read_chunks(content_directory)
    vectors = embed_texts([chunk["text"] for chunk in chunks], "documents")
    index = {
        "model": EMBEDDING_MODEL,
        "queryInstruction": QUERY_INSTRUCTION,
        "dimensions": len(vectors[0]) if vectors else 0,
        "contentDigest": content_digest(chunks),
        "chunks": [dict(chunk, embedding=vector) for chunk, vector in zip(chunks, vectors, strict=True)],
    }
    serialized = json.dumps(index, ensure_ascii=False, indent=2, allow_nan=False) + "\n"
    index_path = Path(index_path)
    index_path.parent.mkdir(parents=True, exist_ok=True)
    index_path.write_text(serialized, encoding="utf-8")
    index_path.with_suffix(".js").write_text("export default " + serialized.rstrip() + ";\n", encoding="utf-8")
    return index


def retrieve_chunks(query, k=4, content_directory=CONTENT_DIRECTORY, index_path=INDEX_PATH):
    if not isinstance(query, str) or not query.strip() or len(query.encode("utf-8")) > 6000:
        raise ValueError("Query must contain text within the 6000-byte limit")
    if type(k) is not int or k < 1:
        raise ValueError("k must be a positive integer")
    chunks = read_chunks(content_directory)
    index = json.loads(Path(index_path).read_text(encoding="utf-8"))
    if not isinstance(index, dict) or index.get("model") != EMBEDDING_MODEL or index.get("queryInstruction") != QUERY_INSTRUCTION:
        raise ValueError("Index model or query instruction changed; rebuild the index")
    if index.get("contentDigest") != content_digest(chunks):
        raise ValueError("Content changed; rebuild the index")
    indexed_chunks = index.get("chunks")
    if not isinstance(indexed_chunks, list) or len(indexed_chunks) != len(chunks):
        raise ValueError("Index chunks do not match the content")
    dimensions = index.get("dimensions")
    if type(dimensions) is not int or dimensions < (1 if chunks else 0):
        raise ValueError("Index dimensions are invalid")
    vectors = []
    for chunk, indexed_chunk in zip(chunks, indexed_chunks, strict=True):
        if not isinstance(indexed_chunk, dict) or any(indexed_chunk.get(key) != chunk[key] for key in ("text", "metadata")):
            raise ValueError("Index chunks do not match the content")
        vectors.append(normalize_vector(indexed_chunk.get("embedding"), dimensions))
    if not chunks:
        return []
    query_vector = normalize_vector(embed_texts([query], "queries")[0], dimensions)
    scores = [sum(left * right for left, right in zip(query_vector, vector, strict=True)) for vector in vectors]
    return [dict(chunks[position], score=scores[position]) for position in sorted(range(len(chunks)), key=lambda position: -scores[position])[:k]]


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("query", nargs="?")
    actions = parser.add_mutually_exclusive_group()
    actions.add_argument("--check", action="store_true")
    actions.add_argument("--build", action="store_true")
    parser.add_argument("--content-dir", type=Path, default=os.environ.get("CONTENT_DIR", CONTENT_DIRECTORY))
    parser.add_argument("--index", type=Path, default=INDEX_PATH)
    parser.add_argument("-k", type=int, default=4)
    arguments = parser.parse_args()
    if arguments.query is not None and (arguments.check or arguments.build):
        parser.error("Use a query, --check, or --build separately")
    try:
        if arguments.check or (arguments.query is None and not arguments.build):
            checked_chunks = read_chunks(arguments.content_dir)
            print(f"Content valid: {len(checked_chunks)} chunks")
        elif arguments.build:
            prepared_index = build_index(arguments.content_dir, arguments.index)
            print(f"Index prepared: {len(prepared_index['chunks'])} chunks, {prepared_index['dimensions']} dimensions")
        else:
            for match in retrieve_chunks(arguments.query, arguments.k, arguments.content_dir, arguments.index):
                print(json.dumps(match, ensure_ascii=False, allow_nan=False))
    except (OSError, ValueError, RuntimeError) as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
