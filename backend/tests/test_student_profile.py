"""Hồ sơ học sinh ảo: tên, giới tính, avatar chọn được và lưu theo từng buổi."""
import pytest

import app.main  # noqa: F401
from agent.library import AVATARS
from app.core.errors import ServiceError
from app.modules import tutoring


def test_mac_dinh_van_la_nam():
    s = tutoring.start_session(1, "ham_so", misconception_id="HS-01", persona="thu_dong")
    assert s["student_name"] == "Nam" and s["student_gender"] == "male"
    assert s["avatar"] and s["avatar"]["gender"] == "male"


def test_hoc_sinh_nu_ten_tu_chon():
    female = next(a for a in AVATARS.values() if a["gender"] == "female")
    s = tutoring.start_session(1, "ham_so", misconception_id="HS-01", persona="thu_dong",
                               student_name="  Thu   Trang ", student_gender="female", avatar_id=female["id"])
    sid = s["session_id"]
    assert s["student_name"] == "Thu Trang" and s["avatar"]["id"] == female["id"]
    tutoring.send_message(sid, "y' = 0 chỉ là điều kiện cần")
    d = tutoring.get_session(sid)
    assert d["student_name"] == "Thu Trang" and d["student_gender"] == "female"
    tutoring.finish_session(sid)
    rep = tutoring.get_report(sid)
    assert rep["student_name"] == "Thu Trang" and rep["avatar"]["id"] == female["id"]
    row = next(x for x in tutoring.tutor_sessions(1) if x["session_id"] == sid)
    assert row["student_name"] == "Thu Trang"


def test_nu_khong_dat_ten_thi_dung_ten_mac_dinh():
    s = tutoring.start_session(1, "ham_so", misconception_id="HS-01", persona="thu_dong", student_gender="female")
    assert s["student_name"] == "Lan" and s["avatar"]["gender"] == "female"


@pytest.mark.parametrize("kw", [{"student_gender": "other"}, {"avatar_id": "khong-co"}, {"student_name": "x" * 31}])
def test_du_lieu_sai_bi_tu_choi(kw):
    with pytest.raises(ServiceError):
        tutoring.start_session(1, "ham_so", misconception_id="HS-01", persona="thu_dong", **kw)


def test_bieu_cam_theo_trang_thai():
    s = tutoring.start_session(1, "ham_so", misconception_id="HS-01", persona="thu_dong")
    sid = s["session_id"]
    assert tutoring.get_session(sid)["student_mood"] == "confident"
    r = tutoring.send_message(sid, "y' = 0 chỉ là điều kiện cần")
    assert r["student_mood"] in ("confused", "happy")
    assert tutoring.get_session(sid)["student_mood"] == r["student_mood"]
