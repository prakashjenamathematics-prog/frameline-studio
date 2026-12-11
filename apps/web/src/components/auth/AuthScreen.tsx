import type { AuthProvider } from '@frameline/shared';
import { ArrowLeft, Check, Circle, Eye, EyeOff, Film } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { API_BASE_URL, apiClient } from '../../lib/api';
import { useStudioStore } from '../../store/useStudioStore';

type CardStep =
  | 'signin'
  | 'create_profile'
  | 'create_verify_email'
  | 'phone_request'
  | 'phone_otp'
  | 'social_confirm';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const COUNTRIES = [
  'India',
  'United States',
  'United Kingdom',
  'Canada',
  'Australia',
  'Germany',
  'France',
  'Japan',
  'Singapore',
  'United Arab Emirates',
  'Other',
];

function GoogleLogo() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.14H1.02v3.14C3.03 21.17 7.19 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.03 14.03A7.2 7.2 0 0 1 4.65 12c0-.7.13-1.39.38-2.03V6.83H1.02A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.02 5.17l4.01-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.19 0 3.03 2.83 1.02 6.83l4.01 3.14c.98-2.95 3.73-5.22 6.97-5.22z"
      />
    </svg>
  );
}

function FacebookLogo() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#1877F2" />
      <path
        fill="#FFFFFF"
        d="M15.12 12.92l.43-2.82h-2.71V8.27c0-.77.38-1.52 1.59-1.52h1.23V4.35s-1.12-.19-2.18-.19c-2.23 0-3.68 1.35-3.68 3.79v2.15H7.32v2.82h2.48v6.82a9.9 9.9 0 0 0 3.04 0v-6.82h2.28z"
      />
    </svg>
  );
}

function TelegramLogo() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#26A5E4" />
      <path
        fill="#FFFFFF"
        d="M17.5 7.2L15.4 17.1c-.16.71-.58.88-1.17.55l-3.23-2.38-1.56 1.5c-.17.17-.32.32-.65.32l.23-3.29 5.99-5.41c.26-.23-.06-.36-.4-.13L7.2 12.9l-3.19-1c-.69-.22-.7-.69.15-1.02l12.46-4.8c.58-.21 1.09.14.88 1.12z"
      />
    </svg>
  );
}

function AppleLogo() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 fill-neutral-900" aria-hidden="true">
      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
    </svg>
  );
}

export function AuthScreen() {
  const {
    login,
    register,
    requestPhoneOtp,
    verifyPhoneOtp,
    oauthLogin,
    authLoading,
    authError,
    clearOauthSetupPrompt,
  } = useStudioStore();

  const [step, setStep] = useState<CardStep>('signin');
  const [providerReadiness, setProviderReadiness] = useState<Record<
    string,
    { configured: boolean }
  > | null>(null);

  // Main ID + Password Sign In
  const [loginId, setLoginId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Adobe Create Account (Step 1 & 2)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [birthMonth, setBirthMonth] = useState<number>(1);
  const [birthYear, setBirthYear] = useState<number>(2000);
  const [country, setCountry] = useState('India');
  const [optionalPhone, setOptionalPhone] = useState('');
  const [emailChallengeId, setEmailChallengeId] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [devEmailCode, setDevEmailCode] = useState<string | null>(null);

  // Mobile OTP Sign-In
  const [normalizedPhone, setNormalizedPhone] = useState('');
  const [phoneChallengeId, setPhoneChallengeId] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [phoneDisplayName, setPhoneDisplayName] = useState('');

  // Quick Social Sign-Up / Sign-In fallback when live OAuth credentials are not configured in .env
  const [socialProvider, setSocialProvider] = useState<
    Exclude<AuthProvider, 'email' | 'phone'>
  >('google');
  const [socialName, setSocialName] = useState('');
  const [socialEmail, setSocialEmail] = useState('');
  const [telegramUsername, setTelegramUsername] = useState('');

  useEffect(() => {
    void apiClient
      .getAuthProviders()
      .then((data) => setProviderReadiness(data))
      .catch(() => undefined);
  }, []);

  const passwordRules = useMemo(() => {
    const hasLength = password.length >= 8;
    const hasMixed = /[a-z]/.test(password) && /[A-Z]/.test(password);
    const hasNumberOrSymbol = /[0-9!@#$%^&*(),.?":{}|<>]/.test(password);
    return {
      hasLength,
      hasMixed,
      hasNumberOrSymbol,
      valid: hasLength && hasMixed && hasNumberOrSymbol,
    };
  }, [password]);

  const handleSignInSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!loginId.trim() || !loginPassword) return;
    await login(loginId.trim(), loginPassword);
  };

  const handleSendPhoneOtp = async (explicitPhone?: string) => {
    const raw = (explicitPhone ?? loginId).trim();
    if (!raw || raw.includes('@')) {
      setLocalError(null);
      setStep('phone_request');
      return;
    }
    setLocalError(null);
    const otpRes = await requestPhoneOtp(raw);
    if (otpRes) {
      setNormalizedPhone(otpRes.phoneNumber);
      setPhoneChallengeId(otpRes.challengeId);
      setDevOtpHint(otpRes.devOtp ?? null);
      setStep('phone_otp');
    }
  };

  const handleSocialIconClick = (provider: Exclude<AuthProvider, 'email' | 'phone'>) => {
    setLocalError(null);
    clearOauthSetupPrompt();

    // If real OAuth credentials are configured on backend, open the official Google / Facebook / Telegram / Apple page!
    if (providerReadiness?.[provider]?.configured) {
      const apiBase = API_BASE_URL.replace(/\/+$/, '');
      const returnTo = encodeURIComponent(`${window.location.origin}/`);
      window.location.assign(`${apiBase}/auth/oauth/${provider}/start?returnTo=${returnTo}`);
      return;
    }

    // Otherwise open clean inline sign-up / sign-in confirmation card for that provider
    setSocialProvider(provider);
    setStep('social_confirm');
  };

  const handleRequestEmailVerification = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!passwordRules.valid) {
      setLocalError('Please meet all 3 password requirements.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiClient.requestEmailVerification({ email });
      setEmailChallengeId(res.challengeId);
      setDevEmailCode(res.devCode ?? null);
      setStep('create_verify_email');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to send verification code.');
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteRegistration = async (e: FormEvent) => {
    e.preventDefault();
    await register({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      name: `${firstName.trim()} ${lastName.trim()}`.trim(),
      email,
      password,
      country,
      birthMonth,
      birthYear,
      phoneNumber: optionalPhone.trim() || undefined,
      emailChallengeId,
      emailCode,
    });
  };

  const handleOtpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await verifyPhoneOtp({
      phoneNumber: normalizedPhone,
      challengeId: phoneChallengeId,
      otp: otpCode,
      name: phoneDisplayName.trim() || undefined,
    });
  };

  const handleSocialSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await oauthLogin({
      provider: socialProvider,
      name: socialName.trim(),
      email: socialProvider !== 'telegram' ? socialEmail.trim() || undefined : undefined,
      telegramUsername:
        socialProvider === 'telegram' ? telegramUsername.trim() || undefined : undefined,
    });
  };

  const combinedError = localError || authError;

  return (
    <div
      className="min-h-screen flex flex-col text-neutral-900"
      style={{
        backgroundColor: '#2B4263',
        backgroundImage: 'linear-gradient(125deg, #476A99 0%, #2B4263 48%, #1C2B42 100%)',
      }}
    >
      {/* Minimal White Brand Top Bar */}
      <header className="h-12 px-6 bg-white border-b border-neutral-200 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded bg-[#001E36] text-[#31A8FF] flex items-center justify-center text-[11px] font-bold">
            FL
          </div>
          <span className="text-sm font-bold tracking-tight text-neutral-900">
            FrameLine Studio
          </span>
        </div>
        <span className="text-xs text-neutral-500 hidden sm:inline">
          Video, Photo &amp; Multi-Track Workspace
        </span>
      </header>

      {/* Centered White Sign-In Card */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-[420px] bg-white rounded-2xl shadow-2xl overflow-hidden border border-neutral-200">
          <div className="px-8 pt-7 pb-6 space-y-5">
            {/* App Logo Row */}
            <div className="flex items-center justify-center gap-2">
              <div className="w-7 h-7 rounded-md bg-[#001E36] text-[#31A8FF] flex items-center justify-center">
                <Film className="w-4 h-4" />
              </div>
              <span className="text-sm font-semibold text-neutral-900">FrameLine Studio</span>
            </div>

            {step === 'signin' && (
              <>
                <div className="text-center space-y-1">
                  <h1 className="text-[22px] font-bold text-neutral-900 tracking-tight">
                    Sign in
                  </h1>
                  <p className="text-xs text-neutral-600">
                    Sign in with your ID and password
                  </p>
                </div>

                {/* Primary ID & Password Sign-In Form */}
                <form onSubmit={handleSignInSubmit} className="space-y-3.5">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-neutral-700">
                      Email ID or Mobile number
                    </label>
                    <input
                      type="text"
                      required
                      value={loginId}
                      onChange={(e) => setLoginId(e.target.value)}
                      placeholder="name@example.com or +91 9876543210"
                      className="w-full px-3 py-2.5 text-sm bg-white text-neutral-900 border border-neutral-400 rounded-md focus:outline-none focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB]"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-medium text-neutral-700">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => void handleSendPhoneOtp()}
                        className="text-[11px] font-medium text-[#1D4ED8] hover:underline"
                      >
                        Sign in with OTP
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full pl-3 pr-10 py-2.5 text-sm bg-white text-neutral-900 border border-neutral-400 rounded-md focus:outline-none focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB]"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword((p) => !p)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-800"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full py-2.5 rounded-full bg-neutral-900 hover:bg-black disabled:opacity-50 text-white text-sm font-semibold transition-colors"
                  >
                    {authLoading ? 'Signing in...' : 'Sign In'}
                  </button>
                </form>

                {/* Or Divider */}
                <div className="flex items-center gap-3">
                  <div className="flex-1 h-px bg-neutral-200" />
                  <span className="text-xs text-neutral-500">Or</span>
                  <div className="flex-1 h-px bg-neutral-200" />
                </div>

                {/* Small Icon Social Sign-Up / Sign-In Row */}
                <div className="space-y-2.5">
                  <div className="text-xs text-center text-neutral-600">
                    Sign up or continue with
                  </div>
                  <div className="flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleSocialIconClick('google')}
                      title="Continue with Google"
                      aria-label="Continue with Google"
                      className="w-11 h-11 rounded-full border border-neutral-300 bg-white hover:bg-neutral-50 flex items-center justify-center shadow-sm transition-colors"
                    >
                      <GoogleLogo />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSocialIconClick('facebook')}
                      title="Continue with Facebook"
                      aria-label="Continue with Facebook"
                      className="w-11 h-11 rounded-full border border-neutral-300 bg-white hover:bg-neutral-50 flex items-center justify-center shadow-sm transition-colors"
                    >
                      <FacebookLogo />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSocialIconClick('telegram')}
                      title="Continue with Telegram"
                      aria-label="Continue with Telegram"
                      className="w-11 h-11 rounded-full border border-neutral-300 bg-white hover:bg-neutral-50 flex items-center justify-center shadow-sm transition-colors"
                    >
                      <TelegramLogo />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSocialIconClick('apple')}
                      title="Continue with Apple"
                      aria-label="Continue with Apple"
                      className="w-11 h-11 rounded-full border border-neutral-300 bg-white hover:bg-neutral-50 flex items-center justify-center shadow-sm transition-colors"
                    >
                      <AppleLogo />
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* Adobe Create an Account (Step 1 of 2) */}
            {step === 'create_profile' && (
              <form onSubmit={handleRequestEmailVerification} className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('signin');
                      setLocalError(null);
                    }}
                    className="text-xs text-neutral-600 hover:text-neutral-900 flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Back
                  </button>
                  <span className="text-[11px] font-medium text-neutral-500">Step 1 of 2</span>
                </div>

                <div>
                  <h2 className="text-xl font-bold text-neutral-900">Create an account</h2>
                  <p className="text-xs text-neutral-600 mt-0.5">
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => setStep('signin')}
                      className="text-[#1D4ED8] hover:underline font-medium"
                    >
                      Sign in
                    </button>
                  </p>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs text-neutral-600">Email address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full px-3 py-2 text-sm bg-white border border-neutral-400 rounded-md"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="block text-xs text-neutral-600">First name</label>
                    <input
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Prakash"
                      className="w-full px-3 py-2 text-sm bg-white border border-neutral-400 rounded-md"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs text-neutral-600">Last name</label>
                    <input
                      type="text"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Jena"
                      className="w-full px-3 py-2 text-sm bg-white border border-neutral-400 rounded-md"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs text-neutral-600">Password</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className="w-full pl-3 pr-10 py-2 text-sm bg-white border border-neutral-400 rounded-md"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  <div className="pt-1 space-y-1">
                    {[
                      { ok: passwordRules.hasLength, label: 'At least 8 characters' },
                      { ok: passwordRules.hasMixed, label: 'Both uppercase and lowercase letters' },
                      { ok: passwordRules.hasNumberOrSymbol, label: 'At least one number or symbol' },
                    ].map((rule) => (
                      <div key={rule.label} className="flex items-center gap-1.5 text-[11px]">
                        {rule.ok ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <Circle className="w-3 h-3 text-neutral-400 shrink-0" />
                        )}
                        <span className={rule.ok ? 'text-emerald-700' : 'text-neutral-500'}>
                          {rule.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="block text-xs text-neutral-600">Birth month</label>
                    <select
                      value={birthMonth}
                      onChange={(e) => setBirthMonth(Number(e.target.value))}
                      className="w-full px-2.5 py-2 text-xs bg-white border border-neutral-400 rounded-md"
                    >
                      {MONTHS.map((m, i) => (
                        <option key={m} value={i + 1}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs text-neutral-600">Birth year</label>
                    <input
                      type="number"
                      min={1920}
                      max={2020}
                      required
                      value={birthYear}
                      onChange={(e) => setBirthYear(Number(e.target.value) || 2000)}
                      className="w-full px-2.5 py-2 text-xs bg-white border border-neutral-400 rounded-md"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="block text-xs text-neutral-600">Country/Region</label>
                    <select
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs bg-white border border-neutral-400 rounded-md"
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs text-neutral-600">Phone (optional)</label>
                    <input
                      type="tel"
                      value={optionalPhone}
                      onChange={(e) => setOptionalPhone(e.target.value)}
                      placeholder="+91 98765..."
                      className="w-full px-2.5 py-2 text-xs bg-white border border-neutral-400 rounded-md"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={busy || authLoading}
                    className="px-6 py-2 rounded-full bg-neutral-900 hover:bg-black disabled:opacity-50 text-white text-xs font-semibold"
                  >
                    {busy ? 'Sending code...' : 'Continue'}
                  </button>
                </div>
              </form>
            )}

            {/* Adobe Email Verification (Step 2 of 2) */}
            {step === 'create_verify_email' && (
              <form onSubmit={handleCompleteRegistration} className="space-y-4">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setStep('create_profile')}
                    className="text-xs text-neutral-600 hover:text-neutral-900 flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Back
                  </button>
                  <span className="text-[11px] font-medium text-neutral-500">Step 2 of 2</span>
                </div>

                <div>
                  <h2 className="text-xl font-bold text-neutral-900">Verify your email</h2>
                  <p className="text-xs text-neutral-600 mt-1">
                    Enter the 6-digit verification code sent to{' '}
                    <span className="font-medium text-neutral-900">{email}</span>
                  </p>
                </div>

                {devEmailCode && (
                  <div className="px-3 py-2 rounded-md bg-neutral-100 border border-neutral-300 text-xs text-neutral-700">
                    Email verification code:{' '}
                    <span className="font-timecode font-bold text-neutral-900">{devEmailCode}</span>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="block text-xs text-neutral-600">6-digit code</label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={emailCode}
                    onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    className="w-full px-3 py-2.5 text-sm font-timecode tracking-widest bg-white border border-neutral-400 rounded-md"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={authLoading || emailCode.length !== 6}
                    className="px-6 py-2 rounded-full bg-neutral-900 hover:bg-black disabled:opacity-50 text-white text-xs font-semibold"
                  >
                    {authLoading ? 'Creating...' : 'Create account'}
                  </button>
                </div>
              </form>
            )}

            {/* Mobile OTP Step 1: Enter Mobile Number */}
            {step === 'phone_request' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSendPhoneOtp(normalizedPhone);
                }}
                className="space-y-4"
              >
                <button
                  type="button"
                  onClick={() => setStep('signin')}
                  className="text-xs text-neutral-600 hover:text-neutral-900 flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
                <div>
                  <h2 className="text-xl font-bold text-neutral-900">Sign in with mobile OTP</h2>
                  <p className="text-xs text-neutral-600 mt-0.5">
                    Enter your mobile number to receive a 6-digit code.
                  </p>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs text-neutral-600">Mobile number</label>
                  <input
                    type="tel"
                    required
                    value={normalizedPhone}
                    onChange={(e) => setNormalizedPhone(e.target.value)}
                    placeholder="+91 9876543210"
                    className="w-full px-3 py-2 text-sm bg-white border border-neutral-400 rounded-md"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="px-6 py-2 rounded-full bg-neutral-900 hover:bg-black text-white text-xs font-semibold"
                  >
                    {authLoading ? 'Sending...' : 'Send 6-Digit Code'}
                  </button>
                </div>
              </form>
            )}

            {/* Mobile OTP Sign-In */}
            {step === 'phone_otp' && (
              <form onSubmit={handleOtpSubmit} className="space-y-4">
                <button
                  type="button"
                  onClick={() => setStep('signin')}
                  className="text-xs text-neutral-600 hover:text-neutral-900 flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>

                <div>
                  <h2 className="text-xl font-bold text-neutral-900">Verify mobile number</h2>
                  <p className="text-xs text-neutral-600 mt-0.5">
                    6-digit code sent to {normalizedPhone}
                  </p>
                </div>

                {devOtpHint && (
                  <div className="px-3 py-2 rounded-md bg-neutral-100 border border-neutral-300 text-xs text-neutral-700">
                    Verification code:{' '}
                    <span className="font-timecode font-bold text-neutral-900">{devOtpHint}</span>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="block text-xs text-neutral-600">
                    Your name (for new accounts)
                  </label>
                  <input
                    type="text"
                    value={phoneDisplayName}
                    onChange={(e) => setPhoneDisplayName(e.target.value)}
                    placeholder="Optional display name"
                    className="w-full px-3 py-2 text-sm bg-white border border-neutral-400 rounded-md"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs text-neutral-600">6-digit code</label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    className="w-full px-3 py-2 text-sm font-timecode tracking-widest bg-white border border-neutral-400 rounded-md"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={authLoading || otpCode.length !== 6}
                    className="px-6 py-2 rounded-full bg-neutral-900 hover:bg-black disabled:opacity-50 text-white text-xs font-semibold"
                  >
                    {authLoading ? 'Verifying...' : 'Verify & Continue'}
                  </button>
                </div>
              </form>
            )}

            {/* Social Account Sign-Up / Sign-In (runs automatically when OAuth app keys aren't set yet) */}
            {step === 'social_confirm' && (
              <form onSubmit={handleSocialSubmit} className="space-y-4">
                <button
                  type="button"
                  onClick={() => setStep('signin')}
                  className="text-xs text-neutral-600 hover:text-neutral-900 flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>

                <div>
                  <h2 className="text-xl font-bold text-neutral-900 capitalize">
                    Continue with {socialProvider === 'google' ? 'Google' : socialProvider}
                  </h2>
                  <p className="text-xs text-neutral-600 mt-0.5">
                    Enter your account details to sign up or sign in.
                  </p>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs text-neutral-600">Full name</label>
                  <input
                    type="text"
                    required
                    value={socialName}
                    onChange={(e) => setSocialName(e.target.value)}
                    placeholder="Prakash Kumar"
                    className="w-full px-3 py-2 text-sm bg-white border border-neutral-400 rounded-md"
                  />
                </div>

                {socialProvider === 'telegram' ? (
                  <div className="space-y-1">
                    <label className="block text-xs text-neutral-600">Telegram username</label>
                    <input
                      type="text"
                      required
                      value={telegramUsername}
                      onChange={(e) => setTelegramUsername(e.target.value)}
                      placeholder="@prakash"
                      className="w-full px-3 py-2 text-sm font-timecode bg-white border border-neutral-400 rounded-md"
                    />
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label className="block text-xs text-neutral-600">
                      {socialProvider === 'google'
                        ? 'Google / Gmail address'
                        : socialProvider === 'facebook'
                        ? 'Facebook email'
                        : 'Apple ID email'}
                    </label>
                    <input
                      type="email"
                      required
                      value={socialEmail}
                      onChange={(e) => setSocialEmail(e.target.value)}
                      placeholder={
                        socialProvider === 'google' ? 'name@gmail.com' : 'name@example.com'
                      }
                      className="w-full px-3 py-2 text-sm bg-white border border-neutral-400 rounded-md"
                    />
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="px-6 py-2 rounded-full bg-neutral-900 hover:bg-black text-white text-xs font-semibold"
                  >
                    {authLoading ? 'Please wait...' : 'Continue'}
                  </button>
                </div>
              </form>
            )}

            {combinedError && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                {combinedError}
              </div>
            )}
          </div>

          {/* Bottom Grey Footer Bar */}
          <div className="bg-neutral-100 border-t border-neutral-200 px-8 py-3.5 text-center text-xs text-neutral-600">
            {step === 'signin' ? (
              <span>
                New to FrameLine?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setLocalError(null);
                    setStep('create_profile');
                  }}
                  className="text-neutral-900 underline font-medium"
                >
                  Create an account
                </button>
              </span>
            ) : (
              <span>Sign in with ID &amp; Password, Google, Facebook, Telegram or Apple</span>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
