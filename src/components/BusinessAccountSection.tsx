import React, { useEffect, useState } from 'react';
import { Building2, Check, CheckCircle2, ShieldCheck, Wallet } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';

interface BusinessAccount {
  id: number;
  userId: number;
  businessName: string;
  legalEntityType: string;
  taxIdEin: string;
  payoutProvider: string;
  businessEmail: string;
  accountIdOrEmail: string;
  bankRoutingSuffix: string;
  currency: string;
  status: string;
  updatedAt: string;
}

interface BusinessAccountSectionProps {
  onToast: (msg: string) => void;
}

export function BusinessAccountSection({ onToast }: BusinessAccountSectionProps) {
  const [account, setAccount] = useState<BusinessAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [businessName, setBusinessName] = useState('');
  const [legalEntityType, setLegalEntityType] = useState('Single-Member LLC');
  const [taxIdEin, setTaxIdEin] = useState('');
  const [payoutProvider, setPayoutProvider] = useState('Stripe Connect');
  const [businessEmail, setBusinessEmail] = useState('');
  const [accountIdOrEmail, setAccountIdOrEmail] = useState('');
  const [bankRoutingSuffix, setBankRoutingSuffix] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [status, setStatus] = useState('verified_active');

  const fetchAccount = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await apiFetch<{ businessAccount: BusinessAccount }>('/api/business-account');
      const acc = data.businessAccount;
      setAccount(acc);
      setBusinessName(acc.businessName || '');
      setLegalEntityType(acc.legalEntityType || 'Single-Member LLC');
      setTaxIdEin(acc.taxIdEin || '');
      setPayoutProvider(acc.payoutProvider || 'Stripe Connect');
      setBusinessEmail(acc.businessEmail || '');
      setAccountIdOrEmail(acc.accountIdOrEmail || '');
      setBankRoutingSuffix(acc.bankRoutingSuffix || '');
      setCurrency(acc.currency || 'USD');
      setStatus(acc.status || 'verified_active');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load business account settings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccount();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const data = await apiFetch<{ businessAccount: BusinessAccount }>('/api/business-account', {
        method: 'PATCH',
        body: JSON.stringify({
          businessName,
          legalEntityType,
          taxIdEin,
          payoutProvider,
          businessEmail,
          accountIdOrEmail,
          bankRoutingSuffix,
          currency,
          status,
        }),
      });
      setAccount(data.businessAccount);
      onToast(`Linked and updated personal business payout account for "${businessName}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save business account.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-zinc-200 rounded-xl p-6 text-xs text-zinc-500 animate-pulse">
        Loading personal business account settings...
      </div>
    );
  }

  return (
    <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden space-y-6">
      <div className="px-6 py-4 bg-stone-50 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-800 shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-zinc-900">
              Personal Business Account &amp; Payout Routing
            </h2>
            <p className="text-xs text-zinc-500">
              Link your business entity, Stripe Connect ID, or business bank account so subscription
              revenue and commission payouts route correctly.
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold shrink-0">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
          <span>Payouts Verified Active</span>
        </div>
      </div>

      <form onSubmit={handleSave} className="p-6 space-y-5">
        {errorMsg && (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Business Legal Name / LLC
            </label>
            <input
              type="text"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="e.g. Vance Media Productions LLC"
              className="w-full px-3.5 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Legal Entity Classification
            </label>
            <select
              value={legalEntityType}
              onChange={(e) => setLegalEntityType(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
            >
              <option value="Single-Member LLC">Single-Member LLC</option>
              <option value="Multi-Member LLC">Multi-Member LLC</option>
              <option value="S-Corporation">S-Corporation</option>
              <option value="C-Corporation">C-Corporation</option>
              <option value="Sole Proprietorship">Sole Proprietorship</option>
              <option value="Partnership">Partnership</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Tax ID / EIN
            </label>
            <input
              type="text"
              required
              value={taxIdEin}
              onChange={(e) => setTaxIdEin(e.target.value)}
              placeholder="XX-XXXXXXX"
              className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Payout Gateway / Processor
            </label>
            <select
              value={payoutProvider}
              onChange={(e) => setPayoutProvider(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
            >
              <option value="Stripe Connect">Stripe Connect (Enterprise)</option>
              <option value="PayPal Business">PayPal Business Account</option>
              <option value="Direct Bank ACH">Direct Bank ACH / Wire</option>
              <option value="Wise Business">Wise Business Multi-Currency</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Payout Currency
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
            >
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="CAD">CAD ($)</option>
              <option value="AUD">AUD ($)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Business Email for Invoicing
            </label>
            <input
              type="email"
              required
              value={businessEmail}
              onChange={(e) => setBusinessEmail(e.target.value)}
              placeholder="billing@yourbusiness.com"
              className="w-full px-3.5 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Merchant Account ID / Connected ID
            </label>
            <input
              type="text"
              required
              value={accountIdOrEmail}
              onChange={(e) => setAccountIdOrEmail(e.target.value)}
              placeholder="acct_1M9xConnectID"
              className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Bank Account Suffix / Routing
            </label>
            <input
              type="text"
              required
              value={bankRoutingSuffix}
              onChange={(e) => setBankRoutingSuffix(e.target.value)}
              placeholder="•••• 4092"
              className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
            />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-stone-50 border border-zinc-200 flex items-start gap-3">
          <Wallet className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs text-zinc-600 space-y-1">
            <p className="font-semibold text-zinc-900">
              Automatic Subscription &amp; Commission Routing
            </p>
            <p>
              When linked, all store checkout subscription charges, equipment lending revenue, and
              affiliate commission settlements transfer directly into your business account ({businessName}).
              Last verified updated: {account?.updatedAt ? new Date(account.updatedAt).toLocaleString() : 'Just now'}.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-100">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 disabled:bg-zinc-300 transition-colors whitespace-nowrap"
          >
            <Check className="w-3.5 h-3.5" />
            {saving ? 'Linking Business Account...' : 'Save & Link Business Account'}
          </button>
        </div>
      </form>
    </div>
  );
}
