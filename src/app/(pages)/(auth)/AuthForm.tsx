"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ChevronLeft, Eye, EyeOff, LockKeyhole, Mail, UserRound } from "lucide-react";
import ch7alLogo from "@/app/icon.png";
import { supabase } from "@/lib/supabase";
import styles from "./auth.module.css";

const screens = {
  login: ["Ch7al", "Track your income and expenses", "Sign in"],
  register: ["Create account", "Create an account to start tracking your money", "Create account"],
  "forgot-password": ["Forgot password", "Enter your email and we’ll send you a reset link", "Send reset link"],
  "new-password": ["New password", "Create a new password for your account.", "Save password"],
} as const;

const gmailAddress = /^[a-z0-9]+(?:\.[a-z0-9]+)*(?:\+[a-z0-9._-]+)?@gmail\.com$/i;

function PasswordField({ confirm, login }: { confirm?: boolean; login?: boolean }) {
  const [visible, setVisible] = useState(false);
  const label = confirm ? "Confirm password" : "Password";
  return <div className={styles.field}>
    <LockKeyhole aria-hidden />
    <input aria-label={label} placeholder={label} name={confirm ? "confirmation" : "password"}
      type={visible ? "text" : "password"} required autoComplete={login ? "current-password" : "new-password"} />
    <button type="button" aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
      onClick={() => setVisible(!visible)}>{visible ? <EyeOff /> : <Eye />}</button>
  </div>;
}

export default function AuthForm({ mode }: { mode: keyof typeof screens }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [title, subtitle, action] = screens[mode];
  const login = mode === "login";
  const register = mode === "register";
  const reset = mode === "new-password";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    if (register && !gmailAddress.test(email)) {
      setMessage("Enter a Gmail address ending in @gmail.com.");
      return;
    }
    const password = String(form.get("password") ?? "");
    setBusy(true);
    setMessage("");
    try {
      if (register) {
        const fullName = String(form.get("name") ?? "").trim();
        if (!fullName) throw new Error("Enter your full name.");
        const { data, error } = await supabase.auth.signUp({ email, password,
          options: { data: { full_name: fullName }, emailRedirectTo: window.location.origin + "/" } });
        if (error) throw error;
        if (data.session) router.replace("/");
        else setMessage("Check your email to confirm your account, then sign in.");
      } else if (login) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.replace("/");
      } else if (reset) {
        if (password !== form.get("confirmation")) throw new Error("Passwords must match.");
        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !data.session) throw new Error("Open a fresh reset link from your email.");
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        router.replace("/");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email,
          { redirectTo: window.location.origin + "/new-password/" });
        if (error) throw error;
        setMessage("If an account exists, check your email for a reset link.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not complete the request. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return <main className={styles.screen}><section className={styles.panel}>
    {login ? <Image className={styles.logo} src={ch7alLogo} alt="" width={82} height={82} unoptimized /> :
      <Link className={styles.back} href="/login/" aria-label="Back to sign in"><ChevronLeft /></Link>}
    <header className={login ? styles.center : undefined}><h1>{title}</h1><p>{subtitle}</p></header>
    <form onSubmit={submit} className={styles.form}>
      {register && <label className={styles.field}><UserRound aria-hidden />
        <input name="name" aria-label="Full name" placeholder="Full name" autoComplete="name" required /></label>}
      {!reset && <label className={styles.field}><Mail aria-hidden /><input name="email" aria-label="Email"
        type="email" placeholder={register ? "you@gmail.com" : "Email"} autoComplete="email" required /></label>}
      {mode !== "forgot-password" && <PasswordField login={login} />}
      {reset && <PasswordField confirm />}
      {login && <Link className={styles.forgot} href="/forgot-password/">Forgot password?</Link>}
      <button className={styles.primary} type="submit" disabled={busy}>{busy ? "Please wait…" : action}</button>
      {login && <Link className={styles.secondary} href="/register/">Create account</Link>}
      <p role="status" className={styles.status}>{message}</p>
    </form>
  </section></main>;
}
