import React, { createContext, useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../services/firebase';
import {
  ensureUserProfile,
  subscribeToUserProfile,
  subscribeToNotifications,
} from '../services/dbService';
import { refreshCurrentUser, logoutUser } from '../services/authService';
import { fetchSystemHealth } from '../services/interviewApi';
import { UserProfile, NotificationItem, SystemHealth } from '../types';
import { useTheme } from './ThemeContext';

export interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  notifications: NotificationItem[];
  unreadCount: number;
  loading: boolean;
  isConfigured: boolean;
  systemHealth: SystemHealth | null;
  refreshVerification: () => Promise<boolean>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [systemHealth, setSystemHealth] = useState<SystemHealth | null>(null);
  const { setTheme } = useTheme();

  useEffect(() => {
    fetchSystemHealth()
      .then((health) => setSystemHealth(health))
      .catch(() => setSystemHealth(null));
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return;
    }

    let unsubProfile: (() => void) | null = null;
    let unsubNotifs: (() => void) | null = null;

    const cleanupSubscriptions = () => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }
      if (unsubNotifs) {
        unsubNotifs();
        unsubNotifs = null;
      }
    };

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      cleanupSubscriptions();
      setFirebaseUser(user);

      if (!user) {
        setProfile(null);
        setNotifications([]);
        setLoading(false);
        return;
      }

      if (!user.emailVerified) {
        setProfile(null);
        setNotifications([]);
        setLoading(false);
        return;
      }

      try {
        const ensured = await ensureUserProfile(user);
        setProfile(ensured);
        if (ensured.preferences?.theme) {
          setTheme(ensured.preferences.theme);
        }
      } catch (err) {
        console.error('Failed to ensure user profile:', err);
      }

      unsubProfile = subscribeToUserProfile(
        user.uid,
        (nextProfile) => {
          setProfile(nextProfile);
          setLoading(false);
        },
        () => {
          setLoading(false);
        }
      );

      unsubNotifs = subscribeToNotifications(user.uid, (items) => {
        setNotifications(items);
      });

      setLoading(false);
    });

    return () => {
      cleanupSubscriptions();
      unsubAuth();
    };
  }, [setTheme]);

  const refreshVerification = useCallback(async (): Promise<boolean> => {
    const updated = await refreshCurrentUser();
    if (!updated) return false;
    setFirebaseUser({ ...updated } as User);
    if (updated.emailVerified) {
      const ensured = await ensureUserProfile(updated);
      setProfile(ensured);
      return true;
    }
    return false;
  }, []);

  const signOut = useCallback(async () => {
    await logoutUser();
    setProfile(null);
    setNotifications([]);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        notifications,
        unreadCount,
        loading,
        isConfigured: isFirebaseConfigured,
        systemHealth,
        refreshVerification,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
