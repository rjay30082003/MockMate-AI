import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  updatePassword,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  EmailAuthProvider,
  deleteUser,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  User,
} from 'firebase/auth';
import { auth, isFirebaseConfigured } from './firebase';

function assertFirebaseReady(): void {
  if (!isFirebaseConfigured || !auth) {
    throw new Error('Firebase is not configured. Please add your Firebase environment keys.');
  }
}

export async function registerWithEmail(fullName: string, email: string, password: string): Promise<User> {
  assertFirebaseReady();
  const cleanName = fullName.trim().slice(0, 120);
  const cleanEmail = email.trim().toLowerCase();

  await setPersistence(auth, browserLocalPersistence);
  const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
  await updateProfile(credential.user, { displayName: cleanName });
  await sendEmailVerification(credential.user);
  return credential.user;
}

export async function loginWithEmail(email: string, password: string, rememberMe: boolean): Promise<User> {
  assertFirebaseReady();
  const cleanEmail = email.trim().toLowerCase();
  await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
  const credential = await signInWithEmailAndPassword(auth, cleanEmail, password);
  return credential.user;
}

export async function loginWithGoogle(): Promise<User> {
  assertFirebaseReady();
  await setPersistence(auth, browserLocalPersistence);
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const credential = await signInWithPopup(auth, provider);
  return credential.user;
}

export async function logoutUser(): Promise<void> {
  assertFirebaseReady();
  await signOut(auth);
}

export async function sendPasswordReset(email: string): Promise<void> {
  assertFirebaseReady();
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
}

export async function resendVerificationEmail(): Promise<void> {
  assertFirebaseReady();
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in to resend a verification email.');
  await sendEmailVerification(user);
}

export async function refreshCurrentUser(): Promise<User | null> {
  assertFirebaseReady();
  const user = auth.currentUser;
  if (!user) return null;
  await user.reload();
  await user.getIdToken(true);
  return auth.currentUser;
}

export function isPasswordProviderUser(user: User | null): boolean {
  if (!user) return false;
  return user.providerData.some((p) => p.providerId === 'password');
}

export async function changeUserPassword(currentPassword: string, newPassword: string): Promise<void> {
  assertFirebaseReady();
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('No authenticated user found.');
  }
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, newPassword);
}

export async function reauthenticateAndDeleteAccount(currentPassword?: string): Promise<void> {
  assertFirebaseReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('No authenticated user found.');
  }

  if (isPasswordProviderUser(user)) {
    if (!currentPassword) {
      throw new Error('Please enter your current password to confirm account deletion.');
    }
    if (!user.email) throw new Error('Missing account email.');
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
  } else {
    const provider = new GoogleAuthProvider();
    await reauthenticateWithPopup(user, provider);
  }

  await deleteUser(user);
}

export async function updateAuthDisplayProfile(fullName: string, photoURL?: string): Promise<void> {
  assertFirebaseReady();
  const user = auth.currentUser;
  if (!user) return;
  await updateProfile(user, {
    displayName: fullName.trim().slice(0, 120),
    ...(photoURL !== undefined ? { photoURL } : {}),
  });
}
