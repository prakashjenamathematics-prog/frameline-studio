import type { AuthProvider } from '@frameline/shared';
import { ArrowLeft, Check, Circle, Eye, EyeOff, Film } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { mobileApiClient } from '../lib/api';
import { useMobileStore } from '../store/useMobileStore';

type MobileAuthStep =
  | 'entry'
  | 'email_signin'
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
  } = useMobileStore();

  const [step, setStep] = useState<MobileAuthStep>('entry');
  const [showMore, setShowMore] = useState(false);
  const [identifier, setIdentifier] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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

  const handleIdentifierContinue = async () => {
    const raw = identifier.trim();
    if (!raw) return;
    setLocalError(null);
    setLookupBusy(true);
    try {
      const res = await mobileApiClient.lookupIdentifier(raw);
      if (res.kind === 'email') {
        setEmail(res.identifier);
        setStep(res.exists ? 'email_signin' : 'create_profile');
      } else {
        setNormalizedPhone(res.identifier);
        const otpRes = await requestPhoneOtp(res.identifier);
        if (otpRes) {
          setChallengeId(otpRes.challengeId);
          setDevOtpHint(otpRes.devOtp ?? null);
          setStep('phone_otp');
        }
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Lookup failed');
    } finally {
      setLookupBusy(false);
    }
  };

  const handleRequestEmailCode = async () => {
    setLocalError(null);
    if (!passwordRules.valid) {
      setLocalError('Meet all 3 password requirements before continuing.');
      return;
    }
    setLookupBusy(true);
    try {
      const res = await mobileApiClient.requestEmailVerification({ email });
      setEmailChallengeId(res.challengeId);
      setDevEmailCode(res.devCode ?? null);
      setStep('create_verify_email');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to send code');
    } finally {
      setLookupBusy(false);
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

  const handleEmailSignIn = async () => {
    await login(email, password);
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
            <View className="flex-row items-center justify-center gap-2">
              <View className="w-7 h-7 rounded-md bg-[#001E36] items-center justify-center">
                <Film size={15} color="#31A8FF" />
              </View>
              <Text className="text-sm font-semibold text-neutral-900">FrameLine Studio</Text>
            </View>

            {step === 'entry' && (
              <>
                <Text className="text-xl font-bold text-center text-neutral-900">
                  Sign in or create an account
                </Text>

                <View className="gap-2.5">
                  <Pressable
                    onPress={() => {
                      setSocialProvider('google');
                      setStep('social_confirm');
                    }}
                    className="py-3 px-4 rounded-full border border-neutral-300 bg-white items-center"
                  >
                    <Text className="text-sm font-medium text-neutral-800">
                      Continue with Google
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      setSocialProvider('facebook');
                      setStep('social_confirm');
                    }}
                    className="py-3 px-4 rounded-full border border-neutral-300 bg-white items-center"
                  >
                    <Text className="text-sm font-medium text-neutral-800">
                      Continue with Facebook
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      setSocialProvider('telegram');
                      setStep('social_confirm');
                    }}
                    className="py-3 px-4 rounded-full border border-neutral-300 bg-white items-center"
                  >
                    <Text className="text-sm font-medium text-neutral-800">
                      Continue with Telegram
                    </Text>
                  </Pressable>

                  {showMore && (
                    <Pressable
                      onPress={() => {
                        setSocialProvider('apple');
                        setStep('social_confirm');
                      }}
                      className="py-3 px-4 rounded-full border border-neutral-300 bg-white items-center"
                    >
                      <Text className="text-sm font-medium text-neutral-800">
                        Continue with Apple
                      </Text>
                    </Pressable>
                  )}

                  <Pressable onPress={() => setShowMore((v) => !v)} className="items-center py-1">
                    <Text className="text-xs font-medium text-[#1D4ED8]">
                      {showMore ? 'Show less' : 'View more'}
                    </Text>
                  </Pressable>
                </View>

                <View className="flex-row items-center gap-3">
                  <View className="flex-1 h-px bg-neutral-200" />
                  <Text className="text-xs text-neutral-500">Or</Text>
                  <View className="flex-1 h-px bg-neutral-200" />
                </View>

                <View className="gap-2">
                  <Text className="text-sm font-semibold text-neutral-900">
                    Continue with email
                  </Text>
                  <Text className="text-xs text-neutral-600">
                    Email address or phone number
                  </Text>
                  <TextInput
                    value={identifier}
                    onChangeText={setIdentifier}
                    autoCapitalize="none"
                    placeholder="name@example.com or +91 9876543210"
                    placeholderTextColor="#9CA3AF"
                    className="px-3 py-2.5 text-sm text-neutral-900 bg-white border border-neutral-400 rounded-md"
                  />
                  <View className="items-end pt-1">
                    <Pressable
                      disabled={lookupBusy || authLoading}
                      onPress={() => void handleIdentifierContinue()}
                      className="px-6 py-2.5 rounded-full bg-neutral-900"
                    >
                      <Text className="text-xs font-semibold text-white">
                        {lookupBusy ? 'Checking...' : 'Continue'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </>
            )}

            {step === 'email_signin' && (
              <View className="gap-3">
                <Pressable onPress={() => setStep('entry')} className="flex-row items-center gap-1">
                  <ArrowLeft size={14} color="#4B5563" />
                  <Text className="text-xs text-neutral-600">Back</Text>
                </Pressable>

                <Text className="text-lg font-bold text-neutral-900">Enter your password</Text>
                <Text className="text-xs text-neutral-600">{email}</Text>

                <View className="relative justify-center">
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    placeholder="Password"
                    placeholderTextColor="#9CA3AF"
                    className="pl-3 pr-10 py-2.5 text-sm text-neutral-900 bg-white border border-neutral-400 rounded-md"
                  />
                  <Pressable onPress={() => setShowPassword((p) => !p)} className="absolute right-3">
                    {showPassword ? (
                      <EyeOff size={18} color="#6B7280" />
                    ) : (
                      <Eye size={18} color="#6B7280" />
                    )}
                  </Pressable>
                </View>

                <View className="items-end">
                  <Pressable
                    disabled={authLoading}
                    onPress={() => void handleEmailSignIn()}
                    className="px-6 py-2.5 rounded-full bg-neutral-900"
                  >
                    {authLoading ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text className="text-xs font-semibold text-white">Continue</Text>
                    )}
                  </Pressable>
                </View>
              </View>
            )}

            {step === 'create_profile' && (
              <View className="gap-3">
                <View className="flex-row justify-between items-center">
                  <Pressable onPress={() => setStep('entry')} className="flex-row items-center gap-1">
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
                    disabled={lookupBusy}
                    onPress={() => void handleRequestEmailCode()}
                    className="px-6 py-2.5 rounded-full bg-neutral-900"
                  >
                    <Text className="text-xs font-semibold text-white">
                      {lookupBusy ? 'Sending...' : 'Continue'}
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
                <Pressable onPress={() => setStep('entry')} className="flex-row items-center gap-1">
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
                <Pressable onPress={() => setStep('entry')} className="flex-row items-center gap-1">
                  <ArrowLeft size={14} color="#4B5563" />
                  <Text className="text-xs text-neutral-600">Back</Text>
                </Pressable>
                <Text className="text-base font-bold text-neutral-900 capitalize">
                  Continue with {socialProvider === 'google' ? 'Google (Gmail)' : socialProvider}
                </Text>

                <TextInput
                  value={socialName}
                  onChangeText={setSocialName}
                  placeholder="Display name"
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
            {step === 'entry' ? (
              <Pressable onPress={() => setStep('create_profile')}>
                <Text className="text-[11px] text-center text-neutral-700">
                  New to FrameLine? <Text className="underline font-semibold">Create an account</Text>
                </Text>
              </Pressable>
            ) : (
              <Text className="text-[11px] text-center text-neutral-600">
                Google, Facebook, Telegram, Apple, Mobile OTP &amp; Email
              </Text>
            )}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
