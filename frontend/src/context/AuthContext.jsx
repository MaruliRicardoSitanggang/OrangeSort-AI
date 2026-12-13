
import { useState, useEffect } from "react";
import { AuthContext } from "./useAuth";
import { supabase } from "../lib/supabaseClient";

export default function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event, currentSession) => {
        setSession(currentSession);
        setLoading(false);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  const account = session?.user;

  const user = account
    ? {
        id: account.id,
        name:
          account.user_metadata?.full_name ||
          account.email?.split("@")[0] ||
          "Pengguna",
        email: account.email || "",
        createdAt: account.created_at,
        emailConfirmedAt: account.email_confirmed_at,
      }
    : null;

  async function login(email, password) {
    const { data, error } =
      await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

    if (error) throw error;

    return data;
  }

  async function register(name, email, password) {
    const { data, error } =
      await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: {
            full_name: name.trim(),
          },
          emailRedirectTo:
            `${window.location.origin}/`,
        },
      });

    if (error) throw error;

    return data;
  }

  async function logout() {
    const { error } = await supabase.auth.signOut({
      scope: "local",
    });

    if (error) {
      window.alert(
        "Gagal keluar dari akun. Silakan coba kembali."
      );
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
