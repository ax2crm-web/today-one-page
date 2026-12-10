-- fortune_logs 표에 일정 요약을 저장할 열 추가
-- 실행: Supabase 대시보드 > SQL Editor 에서 직접 실행
-- 다른 표와 정책(RLS)은 바꾸지 않음. 기존 행의 값은 비어 있음(null)

alter table public.fortune_logs
  add column if not exists schedule_summary text;  -- 일정 요약 (시간 · 제목 줄들)
