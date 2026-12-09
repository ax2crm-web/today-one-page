-- diary_entries 표는 이 마이그레이션 이전에 대시보드에서 이미 만들어져 있었음.
-- (id, created_at, user_id, entry_date, content / RLS 켜짐 / 조회·생성·수정 정책 있음, 삭제 정책 없음)
-- 기존 표를 그대로 쓰므로 여기서는 아무것도 바꾸지 않음.
select 1;
