"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Header from "../components/layout/Header";
import Sidebar from "../components/layout/Sidebar";
import { useAffiliateAuth } from "../context/AffiliateAuthContext";
import {
  getDefaultDemoSettings,
  getDemoPayoutDetails,
  getDemoSettingsFromSnapshot,
  getDemoSettingsSnapshot,
  mergeDemoSettings,
  saveDemoSettings,
  subscribeToDemoSettings,
} from "../services/settingsService";

const initialSettings = getDefaultDemoSettings();
function SectionCard({ title, description, children, id }) {
  return (
    <section id={id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5 border-b border-slate-100 pb-4">
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
        <p className="mt-1 text-sm leading-5 text-slate-500">{description}</p>
      </div>
      {children}
    </section>
  );
}

function PreferenceToggle({ id, label, description, checked, disabled, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div>
        <label htmlFor={id} className="text-sm font-semibold text-slate-800">{label}</label>
        <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>
      </div>
      <input id={id} type="checkbox" role="switch" aria-checked={checked} checked={checked} disabled={disabled} onChange={onChange} className="h-5 w-9 shrink-0 cursor-pointer accent-cyan-600 disabled:cursor-not-allowed" />
    </div>
  );
}

function SaveMessage({ children, error = false }) {
  if (!children) return null;
  return <p role={error ? "alert" : "status"} className={`mt-4 rounded-lg p-3 text-sm ${error ? "bg-rose-50 text-rose-800" : "bg-emerald-50 text-emerald-800"}`}>{children}</p>;
}

export default function SettingsPage() {
  const { affiliate, loading, updateProfile } = useAffiliateAuth();
  const snapshot = useSyncExternalStore(subscribeToDemoSettings, getDemoSettingsSnapshot, () => "");
  const restoredSettings = useMemo(() => getDemoSettingsFromSnapshot(snapshot), [snapshot]);
  if (loading) return <main className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500" role="status">Loading your profile…</main>;
  if (!affiliate) return <main className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-rose-700" role="alert">Sign in to view your profile.</main>;
  return <SettingsForm key={`${snapshot}-${affiliate.id}`} initialSettings={restoredSettings} affiliate={affiliate} updateProfile={updateProfile} />;
}

function SettingsForm({ initialSettings: restoredSettings, affiliate, updateProfile }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [demoSettings, setDemoSettings] = useState(restoredSettings);
  const [profileDraft, setProfileDraft] = useState(() => ({ name: affiliate.name, phone: affiliate.phone || "" }));
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [payoutMessage, setPayoutMessage] = useState("");
  const [payoutError, setPayoutError] = useState(false);
  const [preferencesMessage, setPreferencesMessage] = useState("");
  const [preferencesError, setPreferencesError] = useState(false);
  const [privacyMessage, setPrivacyMessage] = useState("");
  const [privacyError, setPrivacyError] = useState(false);
  const payoutDetails = getDemoPayoutDetails(demoSettings.payoutMethod);

  function savePatch(patch) {
    const next = mergeDemoSettings(demoSettings, patch);
    setDemoSettings(next);
    try {
      const saved = saveDemoSettings(window.sessionStorage, demoSettings, patch);
      return Boolean(saved);
    } catch {
      return false;
    }
  }

  async function handleProfileSave(event) {
    event.preventDefault();
    const profile = { name: profileDraft.name.trim(), phone: profileDraft.phone.trim() };
    const normalizedPhone = profile.phone.replace(/[\s().-]/g, "");
    if (profile.name.length < 2 || profile.name.length > 100) {
      setProfileError(true);
      setProfileMessage("Name must be between 2 and 100 characters.");
      return;
    }
    if (normalizedPhone && !/^\+?\d{7,15}$/.test(normalizedPhone)) {
      setProfileError(true);
      setProfileMessage("Enter a valid phone number with 7 to 15 digits.");
      return;
    }

    setProfileSaving(true);
    setProfileError(false);
    setProfileMessage("");
    try {
      const updated = await updateProfile(profile);
      setProfileDraft({ name: updated.name, phone: updated.phone || "" });
      setProfileMessage("Profile changes saved to your affiliate account.");
    } catch (reason) {
      setProfileError(true);
      setProfileMessage(reason?.message || "Unable to save your profile. Please try again.");
    } finally {
      setProfileSaving(false);
    }
  }

  function handlePayoutSave(event) {
    event.preventDefault();
    const persisted = savePatch({ payoutMethod: demoSettings.payoutMethod });
    setPayoutError(!persisted);
    setPayoutMessage(persisted
      ? "Payout preference saved for this browser session."
      : "Preference changed for this page, but session storage is unavailable.");
  }

  function handlePreferencesSave(event) {
    event.preventDefault();
    const persisted = savePatch({ notifications: demoSettings.notifications });
    setPreferencesError(!persisted);
    setPreferencesMessage(persisted
      ? "Preferences saved for this browser session."
      : "Preferences are active for this page, but session storage is unavailable; changes may not persist after navigating away.");
  }

  function handlePrivacySave(event) {
    event.preventDefault();
    const persisted = savePatch({ privacy: demoSettings.privacy });
    setPrivacyError(!persisted);
    setPrivacyMessage(persisted
      ? "Privacy preferences saved for this browser session."
      : "Preferences changed for this page, but session storage is unavailable.");
  }

  function togglePreference(group, key, value) {
    setDemoSettings((current) => ({
      ...current,
      [group]: { ...current[group], [key]: value },
    }));
    if (group === "notifications") setPreferencesMessage("");
    if (group === "privacy") setPrivacyMessage("");
  }

  const nameInitials = profileDraft.name.trim().split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="min-h-screen lg:pl-64">
        <Header title="Profile & Settings" onMenuClick={() => setMobileOpen(true)} />
        <main className="mx-auto max-w-[1200px] p-4 sm:p-6 lg:p-8">
          <section className="mb-7">
            <p className="text-sm font-medium text-cyan-700">Affiliate workspace</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Profile &amp; Settings</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Your name and phone are saved to your affiliate account. Payout, notification, and privacy preferences remain demo-only.</p>
          </section>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.65fr)]">
            <div className="space-y-5">
              <SectionCard id="profile" title="Profile information" description="Name and phone are saved to your authenticated affiliate account. Email changes are not available here.">
                <form onSubmit={handleProfileSave} noValidate>
                  <div className="mb-6 flex items-center gap-4">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-cyan-100 text-xl font-bold text-cyan-800" aria-label="Profile image placeholder">{nameInitials || "A"}</div>
                    <div><p className="font-semibold text-slate-900">{profileDraft.name}</p><p className="mt-1 text-xs text-slate-500">Profile image placeholder · image upload is not available.</p></div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2"><label htmlFor="display-name" className="mb-1 block text-sm font-medium text-slate-700">Name</label><input id="display-name" required minLength={2} maxLength={100} value={profileDraft.name} onChange={(event) => setProfileDraft((current) => ({ ...current, name: event.target.value }))} className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100" /></div>
                    <div><label htmlFor="profile-email" className="mb-1 block text-sm font-medium text-slate-700">Email address</label><input id="profile-email" type="email" value={affiliate.email} readOnly aria-describedby="profile-email-note" className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-500" /><p id="profile-email-note" className="mt-1 text-xs text-slate-500">Email is read-only.</p></div>
                    <div><label htmlFor="profile-phone" className="mb-1 block text-sm font-medium text-slate-700">Phone number</label><input id="profile-phone" type="tel" maxLength={30} value={profileDraft.phone} onChange={(event) => setProfileDraft((current) => ({ ...current, phone: event.target.value }))} className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100" /></div>
                  </div>
                  <div className="mt-5 grid gap-3 rounded-lg bg-slate-50 p-4 text-sm sm:grid-cols-2">
                    <p className="text-slate-500">Affiliate ID<strong className="mt-1 block font-semibold text-slate-800">{affiliate.id}</strong></p>
                    <p className="text-slate-500">Account status<strong className="mt-1 block capitalize text-emerald-700">{affiliate.status}</strong></p>
                  </div>
                  <SaveMessage error={profileError}>{profileMessage}</SaveMessage>
                  <button type="submit" disabled={profileSaving} className="mt-5 min-h-11 rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2 disabled:cursor-wait disabled:opacity-60">{profileSaving ? "Saving…" : "Save Changes"}</button>
                </form>
              </SectionCard>

              <SectionCard id="notifications" title="Notifications" description="Choose which sample updates you want to see.">
                <form onSubmit={handlePreferencesSave}>
                  <div className="divide-y divide-slate-100">
                    <PreferenceToggle id="notify-orders" label="Referral order updates" description="Updates when a referral is attributed to an order." checked={demoSettings.notifications.referralOrders} onChange={(event) => togglePreference("notifications", "referralOrders", event.target.checked)} />
                    <PreferenceToggle id="notify-commissions" label="Commission status updates" description="Changes to pending, payable, paid, and reversed sample commissions." checked={demoSettings.notifications.commissionStatus} onChange={(event) => togglePreference("notifications", "commissionStatus", event.target.checked)} />
                    <PreferenceToggle id="notify-promotions" label="New promotions" description="Announcements about products available to promote." checked={demoSettings.notifications.newPromotions} onChange={(event) => togglePreference("notifications", "newPromotions", event.target.checked)} />
                    <PreferenceToggle id="notify-announcements" label="Platform announcements" description="General product and service updates in this demo." checked={demoSettings.notifications.announcements} onChange={(event) => togglePreference("notifications", "announcements", event.target.checked)} />
                  </div>
                  <SaveMessage error={preferencesError}>{preferencesMessage}</SaveMessage>
                  <button type="submit" className="mt-5 min-h-11 rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2">Save Preferences</button>
                </form>
              </SectionCard>
            </div>

            <div className="space-y-5">
              <SectionCard id="payout" title="Payout preferences" description="Choose a mock preferred method and review its sample account reference.">
                <form onSubmit={handlePayoutSave}>
                  <div><label htmlFor="payout-method" className="mb-1 block text-sm font-medium text-slate-700">Preferred payout method</label><select id="payout-method" value={demoSettings.payoutMethod} onChange={(event) => { setDemoSettings((current) => ({ ...current, payoutMethod: event.target.value })); setPayoutMessage(""); }} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"><option value="mpesa">M-Pesa</option><option value="bank">Bank transfer</option></select></div>
                  <div className="mt-4 rounded-lg border border-cyan-100 bg-cyan-50/60 p-4">
                    <p className="text-sm font-semibold text-slate-800">{payoutDetails?.label}</p>
                    <label htmlFor="masked-payout" className="mt-3 block text-xs font-medium text-slate-600">Masked demo account reference</label>
                    <input id="masked-payout" readOnly value={payoutDetails?.maskedValue ?? "No demo account reference"} className="mt-1 w-full rounded-lg border border-cyan-100 bg-white px-3 py-2.5 text-sm text-slate-600" />
                    <p className="mt-2 text-xs leading-5 text-slate-500">This is a mock preference only. No payment credentials are collected or saved, and no payout is initiated.</p>
                  </div>
                  <SaveMessage error={payoutError}>{payoutMessage}</SaveMessage>
                  <button type="submit" className="mt-5 min-h-11 rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2">Save Payout Preference</button>
                </form>
              </SectionCard>
              <SectionCard id="privacy" title="Account & privacy" description="These values describe the demo account; they do not control real access or visibility.">
                <div className="flex items-center gap-3 rounded-lg bg-emerald-50 p-4"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /><div><p className="text-sm font-semibold capitalize text-emerald-800">{affiliate.status}</p><p className="mt-1 text-xs text-emerald-700">Affiliate ID: {affiliate.id}</p></div></div>
                <p className="mt-3 text-xs leading-5 text-slate-500">Account status is managed by the platform and cannot be changed from this page.</p>
                <form onSubmit={handlePrivacySave} className="mt-5 border-t border-slate-100 pt-4">
                  <p className="text-sm font-semibold text-slate-900">Privacy preferences</p>
                  <p className="mt-1 text-xs text-slate-500">Demo toggles only; no merchant data is sent.</p>
                  <div className="mt-2 divide-y divide-slate-100">
                    <PreferenceToggle id="privacy-directory" label="Show profile in affiliate directory" description="Mock preference for a possible public affiliate listing." checked={demoSettings.privacy.directoryProfile} onChange={(event) => togglePreference("privacy", "directoryProfile", event.target.checked)} />
                    <PreferenceToggle id="privacy-email" label="Share email with participating merchants" description="This preference does not change real visibility." checked={demoSettings.privacy.showEmailToMerchants} onChange={(event) => togglePreference("privacy", "showEmailToMerchants", event.target.checked)} />
                  </div>
                  <SaveMessage error={privacyError}>{privacyMessage}</SaveMessage>
                  <button type="submit" className="mt-5 min-h-11 rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2">Save Privacy Preferences</button>
                </form>
              </SectionCard>
              <SectionCard title="Security" description="Account security requires platform authentication support.">
                <div className="space-y-3">
                  <div className="rounded-lg border border-slate-200 p-4"><p className="text-sm font-semibold text-slate-800">Password and sign-in</p><p className="mt-1 text-xs leading-5 text-slate-500">Password changes are unavailable in this frontend demo.</p><button type="button" disabled className="mt-3 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-400">Unavailable in demo</button></div>
                  <div className="rounded-lg border border-slate-200 p-4"><p className="text-sm font-semibold text-slate-800">Email verification</p><p className="mt-1 text-xs leading-5 text-slate-500">No verification email is sent by this demo.</p></div>
                  <p className="text-xs leading-5 text-slate-500">These controls do not provide or change real account security.</p>
                </div>
              </SectionCard>
            </div>
          </div>
          <p className="mt-7 text-xs text-slate-500">Your profile is loaded from and saved to your affiliate account. Payout details and notification and privacy preferences remain demo-only and are stored in this browser session.</p>
        </main>
      </div>
    </div>
  );
}
