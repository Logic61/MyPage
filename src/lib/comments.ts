type CommentItem = {
  id: number;
  name: string;
  body: string;
  created_at: string;
  reply_count?: number;
  parent_id?: number | null;
  parent_name?: string | null;
  thread_id?: number | null;
};

type Thread = {
  id: number;
  replyCount: number;
  button: HTMLButtonElement;
  region: HTMLElement;
  list: HTMLOListElement;
  status: HTMLElement;
  more: HTMLButtonElement;
  next: number | null;
  loaded: boolean;
};

const copy = {
  loading: ['正在载入留言……', 'Loading comments…'],
  empty: ['还没有留言，欢迎留下第一条想法。', 'No comments yet. Be the first to share a note.'],
  load_error: ['留言载入失败。', 'Could not load comments.'],
  reviewing: ['正在审核并提交……', 'Reviewing and submitting…'],
  published: ['留言已通过审核并发布。', 'Comment approved and published.'],
  content_violation: ['内容未通过审核，请修改后再试。', 'Your comment did not pass moderation. Please revise and try again.'],
  paused: ['留言暂时关闭，已发布的留言仍可阅读。', 'New comments are currently paused. Published comments remain visible.'],
  hidden: ['这条留言已被隐藏。', 'This comment has been hidden.'],
  reply_unavailable: ['这条留言已无法回复。', 'This comment can no longer be replied to.'],
  rate_limit: ['提交太频繁，请稍等一分钟再试。', 'Too many submissions. Please wait a minute and try again.'],
  invalid: ['请检查昵称与留言内容后重试。', 'Please check your display name and comment, then try again.'],
  unavailable: ['审核服务暂不可用，留言尚未发布，请稍后重试。', 'The moderation service is temporarily unavailable. Please try again later.'],
} as const;

type MessageKey = keyof typeof copy;

export function initComments(root: HTMLElement) {
  if (root.dataset.commentsReady === '1') return;
  root.dataset.commentsReady = '1';

  const isEn = root.dataset.lang === 'en';
  const langIdx = isEn ? 1 : 0;
  const dateFmt = new Intl.DateTimeFormat(isEn ? 'en-US' : 'zh-CN', { dateStyle: 'medium' });
  const t = (zh: string, en: string) => (isEn ? en : zh);

  const endpoint = new URL(root.dataset.endpoint!, document.baseURI);
  endpoint.searchParams.set('page', root.dataset.page!);
  const replyEndpoint = new URL(endpoint);
  replyEndpoint.pathname = `${endpoint.pathname.replace(/\/$/, '')}/replies`;

  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const form = find<HTMLFormElement>('form');
  const countBadge = root.querySelector<HTMLElement>('[data-comment-count]');
  const listStatus = find('[data-list-status]');
  const list = find<HTMLOListElement>('[data-comment-list]');
  const template = find<HTMLTemplateElement>('[data-comment-template]');
  const more = find<HTMLButtonElement>('[data-more]');
  const moreLabel = find('[data-more-label]');
  const retryLabel = find('[data-retry-label]');

  const displayed = new Set<number>();
  let before: number | null = null;
  let totalThreads = 0;
  let threadsEnabled = false;

  const setStatus = (el: HTMLElement, key?: MessageKey) => {
    el.dataset.state = key ?? '';
    el.textContent = key ? copy[key][langIdx] : '';
  };

  const updateCount = (n: number) => {
    totalThreads = Math.max(0, n);
    if (!countBadge) return;
    if (totalThreads === 0) {
      countBadge.hidden = true;
      countBadge.textContent = '';
    } else {
      countBadge.hidden = false;
      countBadge.textContent = isEn
        ? `${totalThreads} ${totalThreads === 1 ? 'thread' : 'threads'}`
        : `${totalThreads} 条`;
    }
  };

  function makeEntry(comment: CommentItem) {
    const entry = template.content.firstElementChild!.cloneNode(true) as HTMLLIElement;
    entry.dataset.commentId = String(comment.id);
    const authorEl = entry.querySelector<HTMLElement>('[data-author]')!;
    authorEl.textContent = comment.name || t('匿名访客', 'Anonymous');
    entry.querySelector<HTMLElement>('[data-body]')!.textContent = comment.body;
    const time = entry.querySelector<HTMLTimeElement>('[data-date]')!;
    time.dateTime = comment.created_at;
    time.textContent = dateFmt.format(new Date(comment.created_at));
    return entry;
  }

  function updateThreadButton(thread: Thread, open: boolean) {
    if (open) {
      thread.button.textContent = t('收起回复', 'Hide replies');
    } else {
      const countText = thread.replyCount > 0 ? ` (${thread.replyCount})` : '';
      thread.button.textContent = `${t('查看回复', 'View replies')}${countText}`;
    }
  }

  function attachReply(entry: HTMLLIElement, comment: CommentItem, thread: Thread) {
    entry.querySelector<HTMLElement>('[data-thread-actions]')!.hidden = false;
    const button = entry.querySelector<HTMLButtonElement>('[data-reply-button]')!;
    const slot = entry.querySelector<HTMLElement>('[data-reply-slot]')!;
    slot.id = `comment-reply-${comment.id}`;
    button.setAttribute('aria-controls', slot.id);
    const targetName = comment.name || t('匿名访客', 'Anonymous');
    let editor: HTMLFormElement | undefined;

    const setOpen = (open: boolean) => {
      editor!.hidden = !open;
      button.setAttribute('aria-expanded', String(open));
      if (open) editor!.querySelector('textarea')!.focus();
      else button.focus();
    };

    button.addEventListener('click', () => {
      if (!editor) {
        editor = form.cloneNode(true) as HTMLFormElement;
        editor.reset();
        editor.classList.add('cmt-form--reply');
        const textarea = editor.querySelector('textarea')!;
        textarea.rows = 3;
        const bodyLabel = textarea.closest('label')!.querySelector('span')!;
        bodyLabel.textContent = t(`回复 ${targetName}`, `Reply to ${targetName}`);
        const send = editor.querySelector<HTMLButtonElement>('[type="submit"]')!;
        send.textContent = t('提交回复', 'Submit reply');
        const cancel = document.createElement('button');
        cancel.type = 'button';
        cancel.className = 'cmt-text-action';
        cancel.textContent = t('收起', 'Cancel');
        cancel.addEventListener('click', () => setOpen(false));
        send.after(cancel);
        attachForm(editor, { comment, thread });
        slot.append(editor);
        setOpen(true);
      } else {
        setOpen(editor.hidden);
      }
    });
  }

  function renderReply(comment: CommentItem, thread: Thread) {
    if (displayed.has(comment.id)) return;
    displayed.add(comment.id);
    const entry = makeEntry(comment);
    entry.querySelector('[data-replies]')!.remove();
    entry.querySelector('[data-thread-button]')!.remove();
    if (comment.parent_name != null) {
      const context = entry.querySelector<HTMLElement>('[data-reply-context]')!;
      context.hidden = false;
      const to = comment.parent_name || t('匿名访客', 'Anonymous');
      context.textContent = t(`回复 ${to}`, `Reply to ${to}`);
    }
    attachReply(entry, comment, thread);
    const next = Array.from(thread.list.children).find(
      (child) => Number((child as HTMLElement).dataset.commentId) > comment.id
    );
    thread.list.insertBefore(entry, next ?? null);
  }

  async function loadReplies(thread: Thread) {
    if (thread.more.disabled) return;
    thread.more.disabled = true;
    setStatus(thread.status, 'loading');
    const url = new URL(endpoint);
    url.searchParams.set('thread', String(thread.id));
    if (thread.next !== null) url.searchParams.set('after', String(thread.next));

    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Unable to load replies');
      const data: { comments: CommentItem[]; next: number | null } = await response.json();
      data.comments.forEach((comment) => renderReply(comment, thread));
      thread.next = data.next;
      thread.loaded = true;
      thread.more.hidden = thread.next === null;
      thread.more.textContent = t('更多回复', 'More replies');
      setStatus(thread.status, thread.list.childElementCount ? undefined : 'empty');
    } catch {
      setStatus(thread.status, 'load_error');
      thread.more.hidden = false;
      thread.more.textContent = t('重试', 'Retry');
    } finally {
      thread.more.disabled = false;
    }
  }

  function openReplies(thread: Thread, open: boolean) {
    thread.region.hidden = !open;
    thread.button.hidden = false;
    thread.button.setAttribute('aria-expanded', String(open));
    updateThreadButton(thread, open);
    if (open && !thread.loaded) void loadReplies(thread);
  }

  function render(comment: CommentItem, prepend = false) {
    if (displayed.has(comment.id)) return;
    displayed.add(comment.id);
    const entry = makeEntry(comment);
    if (threadsEnabled) {
      const region = entry.querySelector<HTMLElement>('[data-replies]')!;
      const thread: Thread = {
        id: comment.id,
        replyCount: Number(comment.reply_count ?? 0),
        button: entry.querySelector<HTMLButtonElement>('[data-thread-button]')!,
        region,
        list: region.querySelector('ol')!,
        status: region.querySelector('[data-replies-status]')!,
        more: region.querySelector('[data-replies-more]')!,
        next: null,
        loaded: false,
      };
      region.id = `comment-thread-${comment.id}`;
      thread.button.setAttribute('aria-controls', region.id);
      if (thread.replyCount > 0) openReplies(thread, false);
      thread.button.addEventListener('click', () => openReplies(thread, region.hidden));
      thread.more.addEventListener('click', () => loadReplies(thread));
      attachReply(entry, comment, thread);
    }
    if (prepend) list.prepend(entry);
    else list.append(entry);
  }

  async function load() {
    more.disabled = true;
    setStatus(listStatus, 'loading');
    const url = new URL(endpoint);
    if (before !== null) url.searchParams.set('before', String(before));

    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Unable to load comments');
      const data: { comments: CommentItem[]; next: number | null; total?: number; threads?: true } = await response.json();
      threadsEnabled = data.threads === true;
      data.comments.forEach((comment) => render(comment));
      before = data.next;
      more.hidden = before === null;
      moreLabel.hidden = false;
      retryLabel.hidden = true;
      updateCount(typeof data.total === 'number' ? data.total : displayed.size);
      setStatus(listStatus, displayed.size ? undefined : 'empty');
    } catch {
      setStatus(listStatus, 'load_error');
      more.hidden = false;
      moreLabel.hidden = true;
      retryLabel.hidden = false;
    } finally {
      more.disabled = false;
    }
  }

  more.addEventListener('click', load);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        void load();
      },
      { rootMargin: '300px 0px' }
    );
    observer.observe(root);
  } else {
    void load();
  }

  function attachForm(editor: HTMLFormElement, reply?: { comment: CommentItem; thread: Thread }) {
    const submit = editor.querySelector<HTMLButtonElement>('[type="submit"]')!;
    const submitStatus = editor.querySelector<HTMLElement>('[data-submit-status]')!;
    const textarea = editor.querySelector<HTMLTextAreaElement>('textarea[name="body"]')!;
    const counter = editor.querySelector<HTMLElement>('[data-char-count]');
    let submission: { id: string; name: string; body: string } | undefined;

    const updateCounter = () => {
      if (counter) counter.textContent = `${textarea.value.length} / 1000`;
    };
    textarea.addEventListener('input', updateCounter);
    updateCounter();

    setStatus(submitStatus);
    submit.disabled = false;

    editor.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (submit.disabled) return;

      const fields = new FormData(editor);
      const name = String(fields.get('nickname') ?? '').trim();
      const body = String(fields.get('body') ?? '').trim();
      if (!body) {
        setStatus(submitStatus, 'invalid');
        return;
      }
      if (!submission || submission.name !== name || submission.body !== body) {
        submission = { id: crypto.randomUUID(), name, body };
      }

      const textFields = Array.from(editor.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea'));
      textFields.forEach((field) => {
        field.readOnly = true;
      });
      submit.disabled = true;
      setStatus(submitStatus, 'reviewing');

      try {
        const response = await fetch(reply ? replyEndpoint : endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            submissionId: submission.id,
            name,
            body,
            website: fields.get('website'),
            parentId: reply?.comment.id ?? null,
          }),
        });
        const data = await response.json();
        if (response.ok) {
          if (reply) {
            const comment = {
              ...data.comment,
              parent_name: data.comment.parent_name === undefined ? reply.comment.name : data.comment.parent_name,
            };
            if (!displayed.has(comment.id)) reply.thread.replyCount += 1;
            renderReply(comment, reply.thread);
            openReplies(reply.thread, true);
          } else {
            threadsEnabled ||= data.threads === true;
            if (!displayed.has(data.comment.id)) updateCount(totalThreads + 1);
            render(data.comment, true);
          }
          editor.reset();
          updateCounter();
          submission = undefined;
          if (listStatus.dataset.state === 'empty') setStatus(listStatus);
          setStatus(submitStatus, 'published');
        } else {
          const errorKey = Object.hasOwn(copy, data.error) ? (data.error as MessageKey) : 'unavailable';
          setStatus(submitStatus, errorKey);
        }
      } catch {
        setStatus(submitStatus, 'unavailable');
      } finally {
        textFields.forEach((field) => {
          field.readOnly = false;
        });
        submit.disabled = false;
      }
    });
  }

  attachForm(form);
}
