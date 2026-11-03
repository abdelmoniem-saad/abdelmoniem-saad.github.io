import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

from ingest import CONTENT_DIRECTORY, INDEX_PATH, read_chunks, retrieve_chunks


def evaluate(questions_path, content_directory, index_path, output_path):
    questions = json.loads(questions_path.read_text(encoding="utf-8"))
    if not isinstance(questions, list) or not questions:
        raise ValueError("Evaluation needs a nonempty list of questions")
    sources = {chunk["metadata"]["source"] for chunk in read_chunks(content_directory)}
    for entry in questions:
        if not isinstance(entry, dict) or not isinstance(entry.get("question"), str) or not entry["question"].strip():
            raise ValueError("Each evaluation entry needs a question")
        if not isinstance(entry.get("expected_file"), str) or entry["expected_file"] not in sources:
            raise ValueError("Expected source is missing from the content")
    hits = {1: 0, 3: 0, 4: 0}
    failures = []
    for position, entry in enumerate(questions, 1):
        matches = retrieve_chunks(entry["question"], 4, content_directory, index_path)
        returned = [match["metadata"]["source"] for match in matches]
        rank = returned.index(entry["expected_file"]) + 1 if entry["expected_file"] in returned else None
        for k in hits:
            hits[k] += rank is not None and rank <= k
        print(f"Question {position}/{len(questions)}: expected source rank {rank or 'outside top 4'}", flush=True)
        if rank is None:
            failures.append({"question": entry["question"], "expected_file": entry["expected_file"], "returned": returned})
    results = {
        "date": datetime.now(timezone.utc).date().isoformat(),
        "questions": len(questions),
        **{f"hit_at_{k}": count / len(questions) for k, count in hits.items()},
    }
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(results))
    for failure in failures:
        print(json.dumps(failure, ensure_ascii=False))
    return results["hit_at_4"] >= 0.8


if __name__ == "__main__":
    root = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser()
    parser.add_argument("--questions", type=Path, default=root / "eval/questions.json")
    parser.add_argument("--content-dir", type=Path, default=CONTENT_DIRECTORY)
    parser.add_argument("--index", type=Path, default=INDEX_PATH)
    parser.add_argument("--output", type=Path, default=root / "frontend/data/eval-results.json")
    arguments = parser.parse_args()
    try:
        passed = evaluate(arguments.questions, arguments.content_dir, arguments.index, arguments.output)
        sys.exit(0 if passed else 1)
    except (OSError, ValueError, RuntimeError) as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
