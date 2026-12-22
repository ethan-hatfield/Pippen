import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors } from '../theme/colors';
import { useAuth } from '../lib/AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  AuthFormErrors,
  AuthMode,
  hasErrors,
  validateAuthForm,
  MIN_PASSWORD_LENGTH,
} from '../lib/authValidation';

export default function AuthScreen() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<AuthMode>('signIn');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<AuthFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isSignUp = mode === 'signUp';

  function switchMode(next: AuthMode) {
    setMode(next);
    setErrors({});
    setFormError(null);
    setNotice(null);
  }

  async function submit() {
    if (busy) return;
    const found = validateAuthForm(mode, { displayName, email, password });
    setErrors(found);
    setFormError(null);
    setNotice(null);
    if (hasErrors(found)) return;

    setBusy(true);
    try {
      if (isSignUp) {
        const res = await signUp(displayName, email, password);
        if (res.error) setFormError(res.error);
        else if (res.needsEmailConfirmation) {
          setPassword('');
          setMode('signIn');
          setNotice('Account created. Check your email for a confirmation link, then sign in here.');
        }
        // With email confirmation off, Supabase returns a session and the
        // app switches to the dashboard on its own.
      } else {
        const res = await signIn(email, password);
        if (res.error) setFormError(res.error);
      }
    } finally {
      setBusy(false);
    }
  }

  if (!isSupabaseConfigured) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Text style={styles.brand}>Planning with Pippen</Text>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Almost there</Text>
          <Text style={styles.body}>
            Sign-in needs a Supabase project. Add your project URL and anon key to a .env file
            (copy .env.example), then restart Expo with npx expo start -c.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.brand}>Planning with Pippen</Text>
        <Text style={styles.tagline}>Your runs, your plan, your friends.</Text>

        <View style={styles.tabs} accessibilityRole="tablist">
          {(['signIn', 'signUp'] as AuthMode[]).map((m) => (
            <Pressable
              key={m}
              onPress={() => switchMode(m)}
              style={[styles.tab, mode === m && styles.tabActive]}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === m }}
            >
              <Text style={[styles.tabText, mode === m && styles.tabTextActive]}>
                {m === 'signIn' ? 'Sign in' : 'Create account'}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.card}>
          {notice && <Text style={styles.notice}>{notice}</Text>}

          {isSignUp && (
            <Field
              label="Name"
              value={displayName}
              onChangeText={setDisplayName}
              error={errors.displayName}
              autoComplete="name"
              textContentType="name"
              placeholder="What friends will see"
            />
          )}
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            error={errors.email}
            autoComplete="email"
            textContentType="emailAddress"
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            error={errors.password}
            secureTextEntry
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            textContentType={isSignUp ? 'newPassword' : 'password'}
            autoCapitalize="none"
            placeholder={isSignUp ? `At least ${MIN_PASSWORD_LENGTH} characters` : undefined}
            onSubmitEditing={submit}
            returnKeyType="go"
          />

          {formError && (
            <Text style={styles.formError} accessibilityRole="alert">
              {formError}
            </Text>
          )}

          <Pressable
            onPress={submit}
            disabled={busy}
            style={({ pressed }) => [styles.button, (pressed || busy) && styles.buttonPressed]}
            accessibilityRole="button"
          >
            {busy ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.buttonText}>{isSignUp ? 'Create account' : 'Sign in'}</Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type FieldProps = React.ComponentProps<typeof TextInput> & { label: string; error?: string };

function Field({ label, error, style, ...input }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...input}
        accessibilityLabel={label}
        placeholderTextColor={colors.textSecondary}
        style={[styles.input, error ? styles.inputError : null, style]}
      />
      {error && <Text style={styles.fieldError}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.navy },
  center: { justifyContent: 'center', padding: 24 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  brand: { fontSize: 30, fontWeight: '800', color: colors.white, textAlign: 'center' },
  tagline: { color: '#C9D3E0', textAlign: 'center', marginTop: 6, marginBottom: 24 },
  tabs: {
    flexDirection: 'row',
    backgroundColor: colors.navyLight,
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  tabActive: { backgroundColor: colors.white },
  tabText: { color: '#C9D3E0', fontWeight: '600' },
  tabTextActive: { color: colors.navy },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 20, gap: 14 },
  cardTitle: { fontWeight: '700', fontSize: 18, color: colors.textPrimary, marginBottom: 6 },
  body: { color: colors.textSecondary, lineHeight: 20 },
  field: { gap: 6 },
  label: { fontWeight: '600', color: colors.textPrimary },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.textPrimary,
    backgroundColor: colors.background,
  },
  inputError: { borderColor: colors.danger },
  fieldError: { color: colors.danger, fontSize: 13 },
  formError: { color: colors.danger, fontWeight: '600' },
  notice: {
    color: colors.forestGreen,
    backgroundColor: '#E6F0E9',
    padding: 12,
    borderRadius: 10,
    fontWeight: '600',
  },
  button: {
    backgroundColor: colors.forestGreen,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  buttonPressed: { opacity: 0.8 },
  buttonText: { color: colors.white, fontWeight: '700', fontSize: 16 },
});
