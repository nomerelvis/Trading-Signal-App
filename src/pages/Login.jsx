import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import './Login.css';

export default function Login() {
  const { login, signup, loading, error } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (mode === 'login') await login(email, password);
    else await signup(email, password, displayName);
  };

  return (
    <div className="auth-screen">
      <div className="auth-hero">
        <div className="auth-hero__mark">Signal<span>Wire</span></div>
        <div>
          <h1 className="auth-hero__headline">Read the market before you enter it.</h1>
          <p className="auth-hero__sub">
            Live entries, targets, and stops across forex and commodities — with a strength
            read on every pair so you know what you're walking into.
          </p>
          <div className="auth-hero__stats" style={{ marginTop: 32 }}>
            <div className="auth-hero__stat">
              <b>6</b>
              <span>Tracked assets</span>
            </div>
            <div className="auth-hero__stat">
              <b>24/5</b>
              <span>Market coverage</span>
            </div>
          </div>
        </div>
        <div className="auth-hero__visual" aria-hidden="true">
          <img className="auth-hero__chart" src="/market-chart.jpe" alt="" />
        </div>
      </div>

      <div className="auth-form-wrap">
        <form className="auth-form" onSubmit={handleSubmit}>
          <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
          <p className="lede">
            {mode === 'login' ? 'Sign in to view today\u2019s signals.' : 'Start on the free tier — upgrade any time.'}
          </p>

          <div className="auth-tabs">
            <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>
              Log in
            </button>
            <button type="button" className={mode === 'signup' ? 'active' : ''} onClick={() => setMode('signup')}>
              Sign up
            </button>
          </div>

          {error && <div className="auth-error" role="alert">{error}</div>}

          {mode === 'signup' && (
            <div className="field">
              <label htmlFor="displayName">Name</label>
              <input
                id="displayName"
                type="text"
                autoComplete="name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              required
            />
          </div>

          <button className="auth-submit" type="submit" disabled={loading}>
            {loading ? 'Please wait\u2026' : mode === 'login' ? 'Log in' : 'Create account'}
          </button>

          <p className="auth-note">
            {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                setMode(mode === 'login' ? 'signup' : 'login');
              }}
            >
              {mode === 'login' ? 'Sign up' : 'Log in'}
            </a>
          </p>
        </form>
      </div>
    </div>
  );
}
