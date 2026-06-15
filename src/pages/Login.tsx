import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import LoginCulturePanel from '../components/login/LoginCulturePanel';
import LoginFormPanel from '../components/login/LoginFormPanel';
import { useDailyReflection } from '../hooks/useDailyReflection';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, loginWithGoogle } = useAuth();
  const [cooldown, setCooldown] = useState(0);
  const navigate = useNavigate();
  const dailyReflection = useDailyReflection();

  const handleGoogleSuccess = useCallback(
    async (credential: string) => {
      setError('');
      setLoading(true);
      try {
        await loginWithGoogle(credential);
        navigate('/dashboard');
      } catch (err: any) {
        console.error('Google login failed:', err);
        const message =
          err.response?.data?.message ||
          err.response?.data?.error ||
          'Google sign-in failed. Please try again.';
        setError(message);
      } finally {
        setLoading(false);
      }
    },
    [loginWithGoogle, navigate]
  );

  const handleGoogleError = useCallback((message: string) => {
    if (/origin is not allowed|403|not configured|unavailable/i.test(message)) {
      setError('Google sign-in is temporarily unavailable. Please use email and password.');
      return;
    }
    setError(message);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err: any) {
      console.error('Login failed:', err);

      if (err.code === 'ERR_NETWORK') {
        setError('Cannot connect to server. Please try again later.');
      } else if (err.response?.status === 401) {
        setError('Invalid email or password');
      } else if (err.response?.status === 500) {
        setError('Server error. Please try again later.');
      } else if (err.response?.status === 429 || /Server is busy/i.test(err?.message || '')) {
        const retryAfterHeader = err.response?.headers?.['retry-after'];
        const retryAfter = retryAfterHeader ? parseInt(retryAfterHeader, 10) : 5;
        setCooldown(retryAfter > 0 ? retryAfter : 5);
        setError('Server is busy. Please wait a moment and try again.');
        const timer = setInterval(() => {
          setCooldown((prev) => {
            if (prev <= 1) {
              clearInterval(timer);
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
      } else {
        setError(err.response?.data?.error || 'Login failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#FAFAFA]">
      <LoginCulturePanel
        reflection={dailyReflection}
        className="hidden lg:flex lg:w-[62%]"
      />
      <LoginFormPanel
        email={email}
        password={password}
        showPassword={showPassword}
        error={error}
        loading={loading}
        cooldown={cooldown}
        onEmailChange={setEmail}
        onPasswordChange={setPassword}
        onTogglePassword={() => setShowPassword((prev) => !prev)}
        onSubmit={handleSubmit}
        onGoogleSuccess={handleGoogleSuccess}
        onGoogleError={handleGoogleError}
      />
    </div>
  );
};

export default Login;
