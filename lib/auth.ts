import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

export type AccountRole = "user" | "admin";
export type LoginMode = AccountRole;

export type UserProfile = {
  id: string;
  username: string;
  profile_image_url: string | null;
  role: AccountRole;
};

type ProfileRow = Omit<UserProfile, "role">;

/** Registers a regular customer through Supabase Auth.
 * A database trigger creates the matching row in public.user_profiles.
 * No role/admin metadata is accepted from the browser.
 */
export async function registerUser(
  email: string,
  password: string,
  username: string,
) {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: { data: { username: username.trim() } },
  });
  if (error) throw error;
  return data;
}

/** Authenticates credentials, then verifies membership in the table for the
 * selected login mode. An admin cannot log in through the user form and vice versa.
 */
export async function loginUser(
  email: string,
  password: string,
  mode: LoginMode,
): Promise<UserProfile> {
  const { data: authData, error: authError } =
    await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

  if (authError) throw authError;
  if (!authData.user) throw new Error("Email atau password tidak valid.");

  try {
    const table = mode === "admin" ? "admin_profiles" : "user_profiles";
    const { data: profile, error } = await supabase
      .from(table)
      .select("id, username, profile_image_url")
      .eq("id", authData.user.id)
      .maybeSingle();

    if (error) throw error;
    if (!profile) {
      throw new Error(
        mode === "admin"
          ? "Akun ini tidak terdaftar sebagai admin."
          : "Akun ini bukan akun pengguna. Silakan pilih mode login yang sesuai.",
      );
    }

    return { ...(profile as ProfileRow), role: mode };
  } catch (error) {
    // Do not leave a session active when this account is not permitted in the
    // selected login portal, or when profile verification fails.
    await supabase.auth.signOut();
    throw error;
  }
}

export async function logoutUser(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

/** Reads the view `public.profiles`, which resolves the currently authenticated
 * Auth account to its user_profiles/admin_profiles row and role.
 */
export async function getCurrentUser(): Promise<UserProfile | null> {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return null;
  return getProfile(authData.user);
}

export async function getProfile(user?: User): Promise<UserProfile | null> {
  let authUser = user;
  if (!authUser) {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    authUser = data.user;
  }

  // public.profiles is a read-only union view over the separate profile tables.
  const { data, error } = await supabase
    .from("profiles")
    .select("id, username, profile_image_url, role")
    .eq("id", authUser.id)
    .maybeSingle();

  if (error) throw error;
  if (data) return data as UserProfile;

  // The fallback is deliberately always a regular user, never admin.
  const metadataUsername = authUser.user_metadata?.username;
  return {
    id: authUser.id,
    username:
      typeof metadataUsername === "string" && metadataUsername.trim()
        ? metadataUsername.trim()
        : authUser.email?.split("@")[0] || "Pengguna",
    profile_image_url: null,
    role: "user",
  };
}

export async function hasValidSession(): Promise<boolean> {
  const { data, error } = await supabase.auth.getUser();
  return !error && Boolean(data.user);
}

export async function isAdmin(): Promise<boolean> {
  const profile = await getCurrentUser();
  return profile?.role === "admin";
}

export async function updateUserProfileImage(file: File): Promise<string> {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) throw new Error("Silakan login kembali.");

  const profile = await getCurrentUser();
  if (!profile) throw new Error("Profil akun tidak ditemukan.");

  const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const path = `${authData.user.id}/avatar.${extension}`;
  const { error: uploadError } = await supabase.storage
    .from("avatars")
    .upload(path, file, {
      upsert: true,
      contentType: file.type,
      cacheControl: "3600",
    });
  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from("avatars").getPublicUrl(path);
  const table = profile.role === "admin" ? "admin_profiles" : "user_profiles";
  const { error: profileError } = await supabase
    .from(table)
    .update({ profile_image_url: data.publicUrl })
    .eq("id", authData.user.id);
  if (profileError) throw profileError;

  return data.publicUrl;
}
