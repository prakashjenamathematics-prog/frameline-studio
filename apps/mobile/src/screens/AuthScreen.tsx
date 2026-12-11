import type { AuthProvider } from '@frameline/shared';
import { ArrowLeft, Check, Circle, Eye, EyeOff } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

const LOGO_IMAGE = require('../../assets/frameline-logo.png');
import { MOBILE_API_BASE_URL, mobileApiClient } from '../lib/api';
import { useMobileStore } from '../store/useMobileStore';

type MobileAuthStep =
  | 'signin'
  | 'create_profile'
  | 'create_verify_email'
  | 'phone_otp'
  | 'social_confirm';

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
  } = useMobileStore();

  const [step, setStep] = useState<MobileAuthStep>('signin');
  const [providerReadiness, setProviderReadiness] = useState<Record<
    string,
    { configured: boolean }
  > | null>(null);

  const [loginId, setLoginId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [country, setCountry] = useState('India');
  const [birthYear, setBirthYear] = useState('2000');

  const [emailChallengeId, setEmailChallengeId] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [devEmailCode, setDevEmailCode] = useState<string | null>(null);

  const [normalizedPhone, setNormalizedPhone] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);

  const [socialProvider, setSocialProvider] = useState<
    Exclude<AuthProvider, 'email' | 'phone'>
  >('google');
  const [socialName, setSocialName] = useState('');
  const [socialEmail, setSocialEmail] = useState('');
  const [tgUsername, setTgUsername] = useState('');

  useEffect(() => {
    void mobileApiClient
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

  const handleSignIn = async () => {
    setLocalError(null);
    if (!loginId.trim() || !loginPassword) return;
    await login(loginId.trim(), loginPassword);
  };

  const handleSendOtp = async () => {
    if (!loginId.trim()) {
      setLocalError('Enter your mobile number in the ID field first.');
      return;
    }
    setLocalError(null);
    const otpRes = await requestPhoneOtp(loginId.trim());
    if (otpRes) {
      setNormalizedPhone(otpRes.phoneNumber);
      setChallengeId(otpRes.challengeId);
      setDevOtpHint(otpRes.devOtp ?? null);
      setStep('phone_otp');
    }
  };

  const handleSocialIconTap = (provider: Exclude<AuthProvider, 'email' | 'phone'>) => {
    setLocalError(null);
    clearOauthSetupPrompt();
    if (providerReadiness?.[provider]?.configured) {
      const apiBase = MOBILE_API_BASE_URL.replace(/\/+$/, '');
      const returnTo = encodeURIComponent('frameline://auth');
      void Linking.openURL(`${apiBase}/auth/oauth/${provider}/start?returnTo=${returnTo}`);
      return;
    }
    setSocialProvider(provider);
    setStep('social_confirm');
  };

  const handleRequestEmailCode = async () => {
    setLocalError(null);
    if (!passwordRules.valid) {
      setLocalError('Meet all 3 password requirements before continuing.');
      return;
    }
    setBusy(true);
    try {
      const res = await mobileApiClient.requestEmailVerification({ email });
      setEmailChallengeId(res.challengeId);
      setDevEmailCode(res.devCode ?? null);
      setStep('create_verify_email');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to send code');
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteRegistration = async () => {
    await register({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      name: `${firstName.trim()} ${lastName.trim()}`.trim(),
      email,
      password,
      country,
      birthMonth: 1,
      birthYear: Number(birthYear) || 2000,
      emailChallengeId,
      emailCode,
    });
  };

  const handleOtpSubmit = async () => {
    await verifyPhoneOtp({
      phoneNumber: normalizedPhone,
      challengeId,
      otp: otpCode,
    });
  };

  const handleSocialSubmit = async () => {
    if (!socialName.trim()) return;
    await oauthLogin({
      provider: socialProvider,
      name: socialName.trim(),
      email: socialProvider !== 'telegram' ? socialEmail.trim() || undefined : undefined,
      telegramUsername:
        socialProvider === 'telegram' ? tgUsername.trim() || undefined : undefined,
    });
  };

  const combinedError = localError || authError;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: '#2B4263' }}
    >
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          padding: 20,
        }}
      >
        <View className="bg-white rounded-2xl overflow-hidden border border-neutral-200">
          <View className="p-6 gap-4">
            <View className="items-center justify-center">
              <Image
                source={LOGO_IMAGE}
                resizeMode="contain"
                style={{ width: 200, height: 64 }}
                accessibilityLabel="FrameLine Studio"
              />
            </View>

            {step === 'signin' && (
              <>
                <View className="items-center gap-1">
                  <Text className="text-xl font-bold text-neutral-900">Sign in</Text>
                  <Text className="text-xs text-neutral-600">
                    Sign in with your ID and password
                  </Text>
                </View>

                <View className="gap-3">
                  <View className="gap-1">
                    <Text className="text-xs font-medium text-neutral-700">
                      Email ID or Mobile number
                    </Text>
                    <TextInput
                      value={loginId}
                      onChangeText={setLoginId}
                      autoCapitalize="none"
                      placeholder="name@example.com or +91 9876543210"
                      placeholderTextColor="#9CA3AF"
                      className="px-3 py-2.5 text-sm text-neutral-900 bg-white border border-neutral-400 rounded-md"
                    />
                  </View>

                  <View className="gap-1">
                    <View className="flex-row justify-between items-center">
                      <Text className="text-xs font-medium text-neutral-700">Password</Text>
                      <Pressable onPress={() => void handleSendOtp()}>
                        <Text className="text-[11px] font-medium text-[#1D4ED8]">
                          Sign in with OTP
                        </Text>
                      </Pressable>
                    </View>
                    <View className="relative justify-center">
                      <TextInput
                        value={loginPassword}
                        onChangeText={setLoginPassword}
                        secureTextEntry={!showPassword}
                        placeholder="Enter your password"
                        placeholderTextColor="#9CA3AF"
                        className="pl-3 pr-10 py-2.5 text-sm text-neutral-900 bg-white border border-neutral-400 rounded-md"
                      />
                      <Pressable
                        onPress={() => setShowPassword((p) => !p)}
                        className="absolute right-3"
                      >
                        {showPassword ? (
                          <EyeOff size={18} color="#6B7280" />
                        ) : (
                          <Eye size={18} color="#6B7280" />
                        )}
                      </Pressable>
                    </View>
                  </View>

                  <Pressable
                    disabled={authLoading}
                    onPress={() => void handleSignIn()}
                    className="py-3 rounded-full bg-neutral-900 items-center"
                  >
                    {authLoading ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text className="text-sm font-semibold text-white">Sign In</Text>
                    )}
                  </Pressable>
                </View>

                <View className="flex-row items-center gap-3">
                  <View className="flex-1 h-px bg-neutral-200" />
                  <Text className="text-xs text-neutral-500">Or</Text>
                  <View className="flex-1 h-px bg-neutral-200" />
                </View>

                <View className="gap-2.5 items-center">
                  <Text className="text-xs text-neutral-600">Sign up or continue with</Text>
                  <View className="flex-row gap-3">
                    <Pressable
                      onPress={() => handleSocialIconTap('google')}
                      className="w-11 h-11 rounded-full border border-neutral-300 bg-white items-center justify-center"
                    >
                      <Text className="text-base font-bold text-[#4285F4]">G</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleSocialIconTap('facebook')}
                      className="w-11 h-11 rounded-full border border-neutral-300 bg-white items-center justify-center"
                    >
                      <Text className="text-base font-bold text-[#1877F2]">f</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleSocialIconTap('telegram')}
                      className="w-11 h-11 rounded-full border border-neutral-300 bg-white items-center justify-center"
                    >
                      <Text className="text-sm font-bold text-[#26A5E4]">TG</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleSocialIconTap('apple')}
                      className="w-11 h-11 rounded-full border border-neutral-300 bg-white items-center justify-center"
                    >
                      <Text className="text-xs font-bold text-neutral-900"></Text>
                    </Pressable>
                  </View>
                </View>
              </>
            )}

            {step === 'create_profile' && (
              <View className="gap-3">
                <View className="flex-row justify-between items-center">
                  <Pressable onPress={() => setStep('signin')} className="flex-row items-center gap-1">
                    <ArrowLeft size={14} color="#4B5563" />
                    <Text className="text-xs text-neutral-600">Back</Text>
                  </Pressable>
                  <Text className="text-[11px] text-neutral-500">Step 1 of 2</Text>
                </View>

                <Text className="text-lg font-bold text-neutral-900">Create an account</Text>

                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholder="Email address"
                  placeholderTextColor="#9CA3AF"
                  className="px-3 py-2 text-sm text-neutral-900 bg-white border border-neutral-400 rounded-md"
                />

                <View className="flex-row gap-2">
                  <TextInput
                    value={firstName}
                    onChangeText={setFirstName}
                    placeholder="First name"
                    placeholderTextColor="#9CA3AF"
                    className="flex-1 px-3 py-2 text-sm text-neutral-900 bg-white border border-neutral-400 rounded-md"
                  />
                  <TextInput
                    value={lastName}
                    onChangeText={setLastName}
                    placeholder="Last name"
                    placeholderTextColor="#9CA3AF"
                    className="flex-1 px-3 py-2 text-sm text-neutral-900 bg-white border border-neutral-400 rounded-md"
                  />
                </View>

                <View className="relative justify-center">
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    placeholder="Strong password"
                    placeholderTextColor="#9CA3AF"
                    className="pl-3 pr-10 py-2 text-sm text-neutral-900 bg-white border border-neutral-400 rounded-md"
                  />
                  <Pressable onPress={() => setShowPassword((p) => !p)} className="absolute right-3">
                    {showPassword ? (
                      <EyeOff size={18} color="#6B7280" />
                    ) : (
                      <Eye size={18} color="#6B7280" />
                    )}
                  </Pressable>
                </View>

                <View className="gap-1">
                  {[
                    { ok: passwordRules.hasLength, label: 'At least 8 characters' },
                    { ok: passwordRules.hasMixed, label: 'Uppercase & lowercase letters' },
                    { ok: passwordRules.hasNumberOrSymbol, label: 'Number or symbol' },
                  ].map((r) => (
                    <View key={r.label} className="flex-row items-center gap-1.5">
                      {r.ok ? (
                        <Check size={13} color="#16A34A" />
                      ) : (
                        <Circle size={12} color="#9CA3AF" />
                      )}
                      <Text className={`text-[11px] ${r.ok ? 'text-emerald-700' : 'text-neutral-500'}`}>
                        {r.label}
                      </Text>
                    </View>
                  ))}
                </View>

                <View className="flex-row gap-2">
                  <TextInput
                    value={birthYear}
                    onChangeText={setBirthYear}
                    keyboardType="number-pad"
                    maxLength={4}
                    placeholder="Birth year"
                    placeholderTextColor="#9CA3AF"
                    className="flex-1 px-3 py-2 text-xs text-neutral-900 bg-white border border-neutral-400 rounded-md"
                  />
                  <TextInput
                    value={country}
                    onChangeText={setCountry}
                    placeholder="Country"
                    placeholderTextColor="#9CA3AF"
                    className="flex-1 px-3 py-2 text-xs text-neutral-900 bg-white border border-neutral-400 rounded-md"
                  />
                </View>

                <View className="items-end">
                  <Pressable
                    disabled={busy}
                    onPress={() => void handleRequestEmailCode()}
                    className="px-6 py-2.5 rounded-full bg-neutral-900"
                  >
                    <Text className="text-xs font-semibold text-white">
                      {busy ? 'Sending...' : 'Continue'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

            {step === 'create_verify_email' && (
              <View className="gap-3">
                <View className="flex-row justify-between items-center">
                  <Pressable
                    onPress={() => setStep('create_profile')}
                    className="flex-row items-center gap-1"
                  >
                    <ArrowLeft size={14} color="#4B5563" />
                    <Text className="text-xs text-neutral-600">Back</Text>
                  </Pressable>
                  <Text className="text-[11px] text-neutral-500">Step 2 of 2</Text>
                </View>

                <Text className="text-lg font-bold text-neutral-900">Verify your email</Text>
                <Text className="text-xs text-neutral-600">Code sent to {email}</Text>

                {devEmailCode && (
                  <View className="px-3 py-2 rounded bg-neutral-100 border border-neutral-300">
                    <Text className="text-xs text-neutral-700">
                      Verification code:{' '}
                      <Text className="font-mono font-bold text-neutral-900">{devEmailCode}</Text>
                    </Text>
                  </View>
                )}

                <TextInput
                  value={emailCode}
                  onChangeText={(t) => setEmailCode(t.replace(/\D/g, ''))}
                  keyboardType="number-pad"
                  maxLength={6}
                  placeholder="6-digit code"
                  placeholderTextColor="#9CA3AF"
                  className="px-3 py-2.5 text-sm font-mono text-neutral-900 bg-white border border-neutral-400 rounded-md"
                />

                <View className="items-end">
                  <Pressable
                    disabled={authLoading || emailCode.length !== 6}
                    onPress={() => void handleCompleteRegistration()}
                    className="px-6 py-2.5 rounded-full bg-neutral-900"
                  >
                    <Text className="text-xs font-semibold text-white">Create account</Text>
                  </Pressable>
                </View>
              </View>
            )}

            {step === 'phone_otp' && (
              <View className="gap-3">
                <Pressable onPress={() => setStep('signin')} className="flex-row items-center gap-1">
                  <ArrowLeft size={14} color="#4B5563" />
                  <Text className="text-xs text-neutral-600">Back</Text>
                </Pressable>
                <Text className="text-base font-bold text-neutral-900">Verify mobile number</Text>
                <Text className="text-xs text-neutral-600">{normalizedPhone}</Text>

                {devOtpHint && (
                  <View className="px-3 py-2 rounded bg-neutral-100 border border-neutral-300">
                    <Text className="text-xs text-neutral-700">
                      Code: <Text className="font-mono font-bold text-neutral-900">{devOtpHint}</Text>
                    </Text>
                  </View>
                )}

                <TextInput
                  value={otpCode}
                  onChangeText={(t) => setOtpCode(t.replace(/\D/g, ''))}
                  keyboardType="number-pad"
                  maxLength={6}
                  placeholder="6-digit OTP"
                  placeholderTextColor="#9CA3AF"
                  className="px-3 py-2.5 text-sm font-mono text-neutral-900 bg-white border border-neutral-400 rounded-md"
                />

                <View className="items-end">
                  <Pressable
                    disabled={authLoading || otpCode.length !== 6}
                    onPress={() => void handleOtpSubmit()}
                    className="px-6 py-2.5 rounded-full bg-neutral-900"
                  >
                    <Text className="text-xs font-semibold text-white">Verify &amp; Continue</Text>
                  </Pressable>
                </View>
              </View>
            )}

            {step === 'social_confirm' && (
              <View className="gap-3">
                <Pressable onPress={() => setStep('signin')} className="flex-row items-center gap-1">
                  <ArrowLeft size={14} color="#4B5563" />
                  <Text className="text-xs text-neutral-600">Back</Text>
                </Pressable>
                <Text className="text-base font-bold text-neutral-900 capitalize">
                  Continue with {socialProvider === 'google' ? 'Google' : socialProvider}
                </Text>

                <TextInput
                  value={socialName}
                  onChangeText={setSocialName}
                  placeholder="Full name"
                  placeholderTextColor="#9CA3AF"
                  className="px-3 py-2.5 text-sm text-neutral-900 bg-white border border-neutral-400 rounded-md"
                />

                {socialProvider === 'telegram' ? (
                  <TextInput
                    value={tgUsername}
                    onChangeText={setTgUsername}
                    autoCapitalize="none"
                    placeholder="@telegram_username"
                    placeholderTextColor="#9CA3AF"
                    className="px-3 py-2.5 text-sm font-mono text-neutral-900 bg-white border border-neutral-400 rounded-md"
                  />
                ) : (
                  <TextInput
                    value={socialEmail}
                    onChangeText={setSocialEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    placeholder={
                      socialProvider === 'google' ? 'name@gmail.com' : 'name@example.com'
                    }
                    placeholderTextColor="#9CA3AF"
                    className="px-3 py-2.5 text-sm text-neutral-900 bg-white border border-neutral-400 rounded-md"
                  />
                )}

                <View className="items-end">
                  <Pressable
                    disabled={authLoading}
                    onPress={() => void handleSocialSubmit()}
                    className="px-6 py-2.5 rounded-full bg-neutral-900"
                  >
                    <Text className="text-xs font-semibold text-white">Continue</Text>
                  </Pressable>
                </View>
              </View>
            )}

            {combinedError && (
              <View className="px-3 py-2 rounded-md bg-red-50 border border-red-200">
                <Text className="text-xs text-red-700">{combinedError}</Text>
              </View>
            )}
          </View>

          <View className="bg-neutral-100 border-t border-neutral-200 px-6 py-3">
            {step === 'signin' ? (
              <Pressable onPress={() => setStep('create_profile')}>
                <Text className="text-[11px] text-center text-neutral-700">
                  New to FrameLine? <Text className="underline font-semibold">Create an account</Text>
                </Text>
              </Pressable>
            ) : (
              <Text className="text-[11px] text-center text-neutral-600">
                ID &amp; Password, Google, Facebook, Telegram or Apple
              </Text>
            )}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
