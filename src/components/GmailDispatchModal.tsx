import { useState } from 'react';
import { Mail, Send, X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { getCachedAccessToken } from '../lib/firebase.ts';
import { useAuth } from '../contexts/AuthContext.tsx';

interface GmailDispatchModalProps {
  defaultRecipient?: string;
  defaultSubject?: string;
  defaultBody?: string;
  onClose: () => void;
  onSent?: () => void;
}

export function GmailDispatchModal({
  defaultRecipient = '',
  defaultSubject = 'FrameLocker Studio Equipment Dispatch & Invoice',
  defaultBody = 'Hello,\n\nYour reserved studio equipment and affiliate gear are ready for dispatch from the FrameLocker vault.\n\nPlease confirm receipt upon pickup.\n\nBest regards,\nFrameLocker Studio Operations',
  onClose,
  onSent,
}: GmailDispatchModalProps) {
  const { signInWithGoogle } = useAuth();
  const [recipient, setRecipient] = useState(defaultRecipient);
  const [subject, setSubject] = useState(defaultSubject);
  const [body, setBody] = useState(defaultBody);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = getCachedAccessToken();
    if (!token) {
      setError('Gmail access token not found. Please sign in with Google again to authorize Gmail permissions.');
      return;
    }

    if (!recipient.trim() || !subject.trim() || !body.trim()) {
      setError('Please fill in recipient email, subject, and message body.');
      return;
    }

    setSending(true);
    setError(null);

    try {
      // Construct RFC 2822 MIME message
      const utf8Subject = `=?UTF-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=`;
      const emailLines = [
        `To: ${recipient.trim()}`,
        `Subject: ${utf8Subject}`,
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: 7bit',
        '',
        body,
      ];
      const rawMessage = emailLines.join('\r\n');
      const encodedMessage = btoa(unescape(encodeURIComponent(rawMessage)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

      const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw: encodedMessage }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error?.message || `Gmail API returned status ${res.status}`);
      }

      setSuccessMsg('Email dispatched successfully via your Gmail account.');
      setTimeout(() => {
        onSent?.();
        onClose();
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send email via Gmail.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-zinc-200 rounded-2xl shadow-xl max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-zinc-900 text-sm">
            <Mail className="w-4 h-4 text-amber-700" />
            <span>Send Dispatch Notice via Gmail</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSendEmail} className="p-6 space-y-4">
          {!getCachedAccessToken() && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start justify-between gap-3">
              <div>
                <span className="font-semibold block mb-0.5">Gmail authorization required</span>
                <span>Please re-authenticate with Google to grant Gmail API dispatch permissions.</span>
              </div>
              <button
                type="button"
                onClick={signInWithGoogle}
                className="px-3 py-1.5 font-semibold bg-amber-700 text-white rounded-lg hover:bg-amber-800 whitespace-nowrap shrink-0"
              >
                Authorize Gmail
              </button>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div>
            <label htmlFor="gmail-to" className="block text-xs font-semibold text-zinc-700 mb-1">
              Recipient Email Address
            </label>
            <input
              id="gmail-to"
              type="email"
              required
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="client@production.com"
              className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
            />
          </div>

          <div>
            <label htmlFor="gmail-subject" className="block text-xs font-semibold text-zinc-700 mb-1">
              Subject Line
            </label>
            <input
              id="gmail-subject"
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
            />
          </div>

          <div>
            <label htmlFor="gmail-body" className="block text-xs font-semibold text-zinc-700 mb-1">
              Message / Invoice Details
            </label>
            <textarea
              id="gmail-body"
              required
              rows={6}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-600 font-sans"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending || !getCachedAccessToken()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 disabled:opacity-50 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{sending ? 'Sending...' : 'Send via Gmail'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
