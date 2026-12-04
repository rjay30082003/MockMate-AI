export function getFriendlyErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!error) return fallback;

  // Handle structured FirestoreErrorInfo thrown by handleFirestoreError
  if (error instanceof Error) {
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed && typeof parsed.error === 'string') {
        return mapRawErrorString(parsed.error, fallback);
      }
    } catch {
      // Not JSON, proceed with regular mapping
    }
    const maybeCode = (error as { code?: string }).code;
    if (maybeCode) {
      return mapFirebaseCode(maybeCode, error.message, fallback);
    }
    return mapRawErrorString(error.message, fallback);
  }

  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = String((error as { code: unknown }).code);
    const msg = 'message' in error ? String((error as { message: unknown }).message) : '';
    return mapFirebaseCode(code, msg, fallback);
  }

  if (typeof error === 'string') {
    return mapRawErrorString(error, fallback);
  }

  return fallback;
}

function mapFirebaseCode(code: string, message: string, fallback: string): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in or resetting your password.';
    case 'auth/weak-password':
      return 'Your password is too weak. Use at least 8 characters with uppercase, lowercase, and a number.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been deactivated. Contact support for assistance.';
    case 'auth/network-request-failed':
      return 'Network error detected. Check your internet connection and try again.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing authentication. Please try again.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Allow popups for this site and try again.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in popup is already open. Please complete or close it first.';
    case 'auth/too-many-requests':
      return 'Too many attempts in a short time. Please wait a few minutes before trying again.';
    case 'auth/requires-recent-login':
      return 'For your security, please re-enter your credentials to confirm this sensitive action.';
    case 'auth/user-token-expired':
    case 'auth/id-token-expired':
      return 'Your session has expired. Please sign in again to continue.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in this Firebase project. Use Google Sign-In or enable Email/Password under Firebase Console > Authentication > Sign-in method.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method. Please sign in with that provider.';
    case 'permission-denied':
    case 'firestore/permission-denied':
      return 'You do not have permission to perform this action. Make sure your email is verified and your account is active.';
    case 'unavailable':
    case 'firestore/unavailable':
      return 'Service is temporarily unreachable. Please check your connection and try again.';
    case 'resource-exhausted':
      return 'Daily database quota has been reached. Please try again later.';
    case 'storage/unauthorized':
      return 'You do not have permission to upload this file. Ensure your email is verified.';
    case 'storage/canceled':
      return 'File upload was cancelled.';
    case 'storage/quota-exceeded':
      return 'Storage quota has been exceeded. Please try again later.';
    default:
      return mapRawErrorString(message, fallback);
  }
}

function mapRawErrorString(raw: string, fallback: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes('missing or insufficient permissions') || lower.includes('permission_denied') || lower.includes('permission-denied')) {
    return 'Access denied. Ensure your email is verified and you have permission for this action.';
  }
  if (lower.includes('quota exceeded')) {
    return 'Daily service quota has been reached. Quota resets the next day.';
  }
  if (lower.includes('client is offline') || lower.includes('network')) {
    return 'Unable to reach the server. Please verify your internet connection.';
  }
  if (lower.includes('operation-not-allowed')) {
    return 'Email/Password sign-in is not enabled yet in Firebase Authentication. Sign in with Google or enable Email/Password in your Firebase Console.';
  }
  if (lower.includes('invalid-credential') || lower.includes('wrong-password')) {
    return 'Incorrect email or password. Please try again.';
  }
  if (lower.includes('email-already-in-use')) {
    return 'An account with this email already exists.';
  }
  if (lower.includes('popup-closed-by-user')) {
    return 'Google sign-in popup was closed before finishing.';
  }
  if (lower.includes('requires-recent-login')) {
    return 'Please sign in again to verify your identity before completing this action.';
  }
  // If already a clean user-facing message from our Express server, pass it through safely
  if (raw.length > 0 && raw.length < 240 && !raw.includes('Firebase:') && !raw.includes('Error (')) {
    return raw;
  }
  return fallback;
}
