"""Run a read-only review for a GitHub Actions pull_request event."""
import json
import os
from pathlib import Path

from app.platform_review.github_app import GitHubApp, NAME, SHA, StaleReview
from app.platform_review.pipeline import run_review
from app.platform_review.sarif import build_sarif


def review_event(event, repository, token):
    pr = event["pull_request"]
    head, base = pr["head"]["sha"], pr["base"]["sha"]
    number = event["number"]
    if (not NAME.fullmatch(repository) or pr["base"]["repo"]["full_name"] != repository
            or type(number) is not int or number < 1 or not SHA.fullmatch(head) or not SHA.fullmatch(base)):
        raise ValueError("Invalid pull request context")
    # Reuse the webhook adapter's commit checks, bounded downloads and diff validation.
    api = GitHubApp(repository, pr["base"]["repo"]["id"], 0, number)
    with api.client:
        api.client.headers["Authorization"] = f"Bearer {token}"
        sources, skipped = api.sources(head, base)
        findings, summary = run_review(sources, skipped)
        api.current(head, base)
    sarif = build_sarif([dict(item, suppressed=False) for item in findings], summary["ruleset"])
    complete = summary["semgrep"] in {"completed", "no_supported_files"}
    sarif["runs"][0]["invocations"] = [{
        "executionSuccessful": complete,
        "properties": {"head": head, **summary},
    }]
    return sarif, summary


def main():
    event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text(encoding="utf-8"))
    summary_path = Path(os.environ["GITHUB_STEP_SUMMARY"])
    try:
        sarif, summary = review_event(event, os.environ["GITHUB_REPOSITORY"], os.environ["GITHUB_TOKEN"])
    except StaleReview:
        summary_path.write_text("The pull request changed during this review. See the check on the latest revision.\n")
        return
    Path("pull-review.sarif").write_text(json.dumps(sarif), encoding="utf-8")
    run = sarif["runs"][0]
    notice = " The report reached the finding limit." if summary["findings_truncated"] else ""
    summary_path.write_text(
        f"Scanned {summary['files_reviewed']} files. Skipped {summary['files_skipped']} files. "
        f"Reported {len(run['results'])} findings. Semgrep status: {summary['semgrep']}.{notice}\n\n"
        "Download the SARIF artifact for rule IDs and line numbers.\n", encoding="utf-8")
    if not run["invocations"][0]["executionSuccessful"]:
        raise SystemExit("Semgrep did not complete. The artifact contains partial results.")


if __name__ == "__main__":
    main()
