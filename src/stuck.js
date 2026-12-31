// A video that has been waiting far too long: what the service says about it, in plain Russian, and a
// ready message for the service's support.

export const STUCK_AFTER = 3600;
/** The service itself says it is not sure the task was taken: no need to wait the whole hour. */
export const UNCONFIRMED_AFTER = 600;
/** 888API: "whether the generation service accepted it is not confirmed yet, do not submit again". */
export const UNCONFIRMED = /(受理|接收|提交)[^，。；]{0,8}(尚未|未能|无法)确认|勿重复提交/;

/** What the service wrote about a task that is still running, if anything. */
export function serviceNote(task) {
  const e = task?.error;
  const all = [e?.message, e, task?.fail_reason, task?.message, task?.data?.fail_reason];
  const s = all.find((x) => typeof x === 'string' && x.trim());
  return s ? s.trim().slice(0, 500) : null;
}

/** When the task now being waited for was sent: another channel or a resend starts the clock anew. */
function sentAt(row) {
  let last = 0;
  try {
    last = Number(JSON.parse(row.attempts || '[]').at(-1)?.at) || 0;
  } catch {
    // no attempts
  }
  return Math.max(row.created_at, last);
}

function supportText(row, unconfirmed) {
  // The services are Chinese: Beijing time.
  const at = new Date((sentAt(row) + 8 * 3600) * 1000).toISOString().slice(0, 19).replace('T', ' ');
  if (row.provider === 'kie') {
    return `Hello! My task has been waiting for a long time without a result. Please check it.\nTask ID: ${row.task_id}\nModel: ${row.model}\nSubmitted: ${at} (UTC+8)\nPlease confirm whether it is being processed. If not, please mark it as failed and refund the credits. Thank you!`;
  }
  return [
    '您好，我的视频任务长时间没有结果，请帮忙核查：',
    `任务号：${row.task_id}`,
    `型号：${row.model}`,
    `提交时间（北京时间，约）：${at}`,
    row.money_charged > 0 ? `已扣费：${row.money_charged.toFixed(2)} 元` : '',
    unconfirmed ? '页面提示"生成服务是否受理尚未确认"。' : '',
    '请确认该任务是否已被受理；如未受理，请将任务标记为失败并退款。谢谢！',
  ].filter(Boolean).join('\n');
}

/** Where 888API answers (its page «关于我们», 联系支持): WeChat by the QR code there, or the QQ group. */
const CONTACT_888 = { url: 'https://888api.xin/about#support', qq: '1062453479' };

/** null while the wait is normal; else { unconfirmed, original, support, contact }. */
export function stuckInfo(row, at, personal) {
  if ((row.kind || 'video') !== 'video' || row.provider === 'local') return null;
  if (!['queued', 'in_progress'].includes(row.status) || !row.task_id) return null;
  const unconfirmed = UNCONFIRMED.test(row.service_note || '');
  if (at - sentAt(row) < (unconfirmed ? UNCONFIRMED_AFTER : STUCK_AFTER)) return null;
  return {
    unconfirmed,
    // The account at the service belongs to the owner: only they can write to its support.
    original: personal ? row.service_note || null : null,
    support: personal ? supportText(row, unconfirmed) : null,
    contact: personal && (row.provider || '888') === '888' ? CONTACT_888 : null,
  };
}
