"""Đọc đáp án ngay từ data/exams/*.json để test không phụ thuộc vị trí A/B/C/D (đề có thể được xáo lại)."""
import json

from settings import DATA_DIR


def load_exam(exam_id):
    with open(DATA_DIR / "exams" / f"{exam_id}.json", encoding="utf-8") as f:
        return json.load(f)


def correct_answers(exam_id):
    """{mã câu: đáp án đúng} cho cả đề."""
    return {q["id"]: q["answer"] for q in load_exam(exam_id)["questions"]}


def option_with_misconception(exam_id, misconception_id):
    """(mã câu, phương án) đầu tiên mà chọn vào sẽ bị gắn lỗi sai misconception_id."""
    for q in load_exam(exam_id)["questions"]:
        for option, mis in q["misconceptions"].items():
            if mis == misconception_id:
                return q["id"], option
    raise LookupError(f"{exam_id} không có phương án nào gắn lỗi {misconception_id}")


def wrong_option(exam_id, question_id):
    """Một phương án sai bất kỳ của câu question_id."""
    q = next(q for q in load_exam(exam_id)["questions"] if q["id"] == question_id)
    return next(o for o in sorted(q["options"]) if o != q["answer"])
