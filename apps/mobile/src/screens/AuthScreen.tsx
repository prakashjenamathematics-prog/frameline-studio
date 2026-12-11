import type { AuthProvider } from '@frameline/shared';
import { ArrowLeft, Eye, EyeOff, Film } from 'lucide-react-native';
import { useState } from 'react';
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

type MobileAuthStep = 'entry' | 'email_password' | 'phone_otp' | 'social_confirm';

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

  const [accountExists, setAccountExists] = useState(true);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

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

  const handleIdentifierContinue = async () => {
    const raw = identifier.trim();
    if (!raw) return;
    setLocalError(null);
    setLookupBusy(true);
    try {
      const res = await mobileApiClient.lookupIdentifier(raw);
      if (res.kind === 'email') {
        setIdentifier(res.identifier);
        setAccountExists(res.exists);
        setStep('email_password');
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

  const handleEmailSubmit = async () => {
    if (accountExists) {
      await login(identifier, password);
    } else if (name.trim()) {
      await register(name.trim(), identifier, password);
    }
  };

  const handleOtpSubmit = async () => {
    await verifyPhoneOtp({
      phoneNumber: normalizedPhone,
      challengeId,
      otp: otpCode,
      name: name.trim() || undefined,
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
            {/* App Logo Row */}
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

            {step === 'email_password' && (
              <View className="gap-3">
                <Pressable
                  onPress={() => setStep('entry')}
                  className="flex-row items-center gap-1"
                >
                  <ArrowLeft size={14} color="#4B5563" />
                  <Text className="text-xs text-neutral-600">Back</Text>
                </Pressable>

                <Text className="text-base font-bold text-neutral-900">
                  {accountExists ? 'Enter your password' : 'Create your account'}
                </Text>
                <Text className="text-xs text-neutral-600">{identifier}</Text>

                {!accountExists && (
                  <TextInput
                    value={name}
                    onChangeText={setName}
                    placeholder="Full name"
                    placeholderTextColor="#9CA3AF"
                    className="px-3 py-2.5 text-sm text-neutral-900 bg-white border border-neutral-400 rounded-md"
                  />
                )}

                <View className="relative justify-center">
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    placeholder="Password (min 6 chars)"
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

                <View className="flex-row justify-between items-center pt-1">
                  <Pressable onPress={() => setAccountExists((v) => !v)}>
                    <Text className="text-xs text-[#1D4ED8]">
                      {accountExists ? 'Create account' : 'Sign in instead'}
                    </Text>
                  </Pressable>
                  <Pressable
                    disabled={authLoading}
                    onPress={() => void handleEmailSubmit()}
                    className="px-6 py-2.5 rounded-full bg-neutral-900"
                  >
                    {authLoading ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text className="text-xs font-semibold text-white">
                        {accountExists ? 'Sign In' : 'Create'}
                      </Text>
                    )}
                  </Pressable>
                </View>
              </View>
            )}

            {step === 'phone_otp' && (
              <View className="gap-3">
                <Pressable
                  onPress={() => setStep('entry')}
                  className="flex-row items-center gap-1"
                >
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
                <Pressable
                  onPress={() => setStep('entry')}
                  className="flex-row items-center gap-1"
                >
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
            <Text className="text-[11px] text-center text-neutral-600">
              Google, Facebook, Telegram, Mobile OTP &amp; Email ID
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
