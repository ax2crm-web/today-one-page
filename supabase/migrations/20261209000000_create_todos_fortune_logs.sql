-- =========================================================
-- todos : 할 일 표
-- =========================================================
create table public.todos (
  id          bigint generated always as identity primary key,  -- 할 일 한 건을 구분하는 고유 번호
  user_id     uuid not null default auth.uid()
              references auth.users (id),                        -- 할 일을 만든 사람
  title       text not null,                                     -- 할 일 내용
  done        boolean not null default false,                    -- 완료 여부
  created_at  timestamptz not null default now()                 -- 저장된 시각
);

alter table public.todos enable row level security;

create policy "todos: 본인만 조회"
  on public.todos for select
  to authenticated
  using (auth.uid() = user_id);

create policy "todos: 본인만 생성"
  on public.todos for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "todos: 본인만 수정"
  on public.todos for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 삭제 정책 없음: RLS가 켜져 있으므로 삭제는 모두 거부됨


-- =========================================================
-- fortune_logs : 운세 기록 표 (생년월일은 저장하지 않음)
-- =========================================================
create table public.fortune_logs (
  id            bigint generated always as identity primary key,  -- 운세 기록 한 건을 구분하는 고유 번호
  user_id       uuid not null default auth.uid()
                references auth.users (id),                        -- 운세를 본 사람
  fortune_date  date not null default current_date,                -- 운세 날짜
  iljin         text,                                              -- 그날의 일진 (예: 정축)
  content       text not null,                                     -- Claude가 쓴 풀이
  created_at    timestamptz not null default now(),                -- 저장된 시각
  unique (user_id, fortune_date)                                   -- 한 사람당 하루 1건
);

alter table public.fortune_logs enable row level security;

create policy "fortune_logs: 본인만 조회"
  on public.fortune_logs for select
  to authenticated
  using (auth.uid() = user_id);

create policy "fortune_logs: 본인만 생성"
  on public.fortune_logs for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "fortune_logs: 본인만 수정"
  on public.fortune_logs for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 삭제 정책 없음: RLS가 켜져 있으므로 삭제는 모두 거부됨
