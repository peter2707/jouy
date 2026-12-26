import type { Language } from '@jouy/shared';

export type NewsKind = 'accepted' | 'message' | 'offer';

interface Words {
  subject: Record<NewsKind, string>;
  body: Record<NewsKind, string>;
  open: string;
  why: string;
  stop: string;
}

const WORDS: Record<Language, Words> = {
  km: {
    subject: {
      accepted: 'សំណើរបស់អ្នកត្រូវបានយល់ព្រម',
      message: 'អ្នកមានសារថ្មី',
      offer: 'អ្នកមានសំណើថ្មី',
    },
    body: {
      accepted: 'សំណើរបស់អ្នកលើការងារ «{title}» ត្រូវបានយល់ព្រមហើយ។ ចូលមើលអាសយដ្ឋាន និងផ្ញើសារ។',
      message: 'មានគេផ្ញើសារមកអ្នក អំពីការងារ «{title}»។',
      offer: 'មានគេដាក់សំណើលើការងាររបស់អ្នក «{title}»។',
    },
    open: 'បើកក្នុង Jouy',
    why: 'អ្នកទទួលបានអ៊ីមែលនេះ ព្រោះអ្នកមានគណនី Jouy។',
    stop: 'ឈប់ទទួលអ៊ីមែលទាំងនេះ',
  },
  en: {
    subject: {
      accepted: 'Your offer was accepted',
      message: 'You have a new message',
      offer: 'You have a new offer',
    },
    body: {
      accepted: 'Your offer on “{title}” was accepted. Open it for the address and messages.',
      message: 'Someone sent you a message about “{title}”.',
      offer: 'Someone made an offer on your task “{title}”.',
    },
    open: 'Open in Jouy',
    why: 'You get this email because you have a Jouy account.',
    stop: 'Stop these emails',
  },
  zh: {
    subject: { accepted: '您的报价已被接受', message: '您有新消息', offer: '您有新报价' },
    body: {
      accepted: '您对“{title}”的报价已被接受。打开即可查看地址和消息。',
      message: '有人就“{title}”给您发了消息。',
      offer: '有人对您的任务“{title}”提交了报价。',
    },
    open: '在 Jouy 中打开',
    why: '您收到此邮件，是因为您有 Jouy 账户。',
    stop: '不再接收此类邮件',
  },
};

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escape = (text: string) => text.replace(/[&<>"]/g, (character) => ESCAPES[character]);

/** Says what happened, but never what a message said: emails are read on shared phones too. */
export function writeNewsEmail(news: {
  kind: NewsKind;
  language: Language;
  title: string;
  url: string;
  unsubscribeUrl: string;
}) {
  const { kind, language, title, url, unsubscribeUrl } = news;
  const words = WORDS[language];
  const say = (task: string) => words.body[kind].replace('{title}', () => task);
  return {
    subject: `${words.subject[kind]} · Jouy`,
    text: `${say(title)}\n\n${words.open}: ${url}\n\n${words.why}\n${words.stop}: ${unsubscribeUrl}\n`,
    html: `<!doctype html>
<html lang="${language}"><body style="margin:0;background:#f3f6f4;color:#15261f;font-family:system-ui,sans-serif;line-height:1.7">
<div style="max-width:480px;margin:0 auto;padding:24px 16px">
<p style="font-size:24px;font-weight:800;color:#0b6b4b;margin:0 0 16px">Jouy</p>
<div style="background:#fff;border:1px solid #ccd8d1;border-radius:14px;padding:20px">
<p style="margin:0 0 20px;font-size:17px">${say(escape(title))}</p>
<a href="${escape(url)}" style="display:inline-block;background:#0b6b4b;color:#fff;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:600">${words.open}</a>
</div>
<p style="font-size:14px;color:#52645c">${words.why} <a href="${escape(unsubscribeUrl)}" style="color:#52645c">${words.stop}</a></p>
</div></body></html>`,
  };
}
