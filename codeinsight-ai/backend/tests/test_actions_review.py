import unittest
from unittest.mock import patch

from app.platform_review import actions_review


class ActionsReviewTests(unittest.TestCase):
    repo = "sample/review"
    head = "a" * 40
    base = "b" * 40

    def event(self):
        return {"number": 7, "pull_request": {
            "head": {"sha": self.head},
            "base": {"sha": self.base, "repo": {"full_name": self.repo, "id": 99}},
        }}

    @patch.object(actions_review, "GitHubApp")
    def test_rejects_another_repository_before_fetch(self, github):
        with self.assertRaises(ValueError):
            actions_review.review_event(self.event(), "someone/else", "test")
        github.assert_not_called()

    @patch.object(actions_review, "run_review")
    @patch.object(actions_review, "GitHubApp")
    def test_scan_records_revision_and_partial_coverage(self, github, pipeline):
        api = github.return_value
        api.sources.return_value = ([], 1)
        pipeline.return_value = ([], {"ruleset": "test", "semgrep": "partial", "files_skipped": 1})
        sarif, _ = actions_review.review_event(self.event(), self.repo, "test")
        api.sources.assert_called_once_with(self.head, self.base)
        api.current.assert_called_once_with(self.head, self.base)
        invocation = sarif["runs"][0]["invocations"][0]
        self.assertFalse(invocation["executionSuccessful"])
        self.assertEqual(invocation["properties"]["head"], self.head)
        self.assertEqual(invocation["properties"]["files_skipped"], 1)

    @patch.object(actions_review, "run_review")
    @patch.object(actions_review, "GitHubApp")
    def test_changed_head_discards_results(self, github, pipeline):
        github.return_value.sources.return_value = ([], 0)
        github.return_value.current.side_effect = actions_review.StaleReview()
        pipeline.return_value = ([], {})
        with self.assertRaises(actions_review.StaleReview):
            actions_review.review_event(self.event(), self.repo, "test")
