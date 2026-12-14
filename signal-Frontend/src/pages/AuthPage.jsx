import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import './Login.css';

export default function AuthPage({ mode }) {
  const isSignUp = mode === 'signup';
  const { signIn, signUp, loading, error } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSignUp) await signUp(email, password);
    else await signIn(email, password);
  };

  return (
    <div className="auth-screen">
      <div className="auth-hero">
        <div className="auth-hero__mark">Signal<span>Wire</span></div>
        <div className="auth-hero__copy">
          <h1 className="auth-hero__headline">Read the market before you enter it.</h1>
          <p className="auth-hero__sub">
            Live entries, targets, and stops across forex and commodities — with a strength
            read on every pair so you know what you're walking into.
          </p>
          <div className="auth-hero__stats">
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
          <h1>{isSignUp ? 'Create your account' : 'Welcome back'}</h1>
          <p className="lede">
            {isSignUp ? 'Start on the free tier — upgrade any time.' : 'Sign in to view today\u2019s signals.'}
          </p>

          <nav className="auth-tabs" aria-label="Account access">
            <Link to="/login" className={!isSignUp ? 'active' : ''} aria-current={!isSignUp ? 'page' : undefined}>
              Sign in
            </Link>
            <Link to="/signup" className={isSignUp ? 'active' : ''} aria-current={isSignUp ? 'page' : undefined}>
              Sign up
            </Link>
          </nav>

          {error && <div className="auth-error" role="alert">{error}</div>}

          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={8}
              required
            />
          </div>

          <button className="auth-submit" type="submit" disabled={loading}>
            {loading ? 'Please wait\u2026' : isSignUp ? 'Create account' : 'Sign in'}
          </button>

          <p className="auth-note">
            {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
            <Link to={isSignUp ? '/login' : '/signup'}>
              {isSignUp ? 'Sign in' : 'Sign up'}
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
