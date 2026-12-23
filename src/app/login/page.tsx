import type { Metadata } from "next";
import Link from "next/link";
import { LogoMark } from "@/components/logo";
import { LoginForm } from "./login-form";
import styles from "./login.module.css";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className={styles.screen}>
      <Link href="/" className={styles.brand}>
        <LogoMark size={28} />
        Dayline
      </Link>
      <LoginForm>
        <p className={styles.small}>
          Your tasks are stored in your own account. You can delete the account and everything in it from Settings.
        </p>
      </LoginForm>
    </main>
  );
}
