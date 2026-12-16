import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

// Your web app's Firebase configuration (Firebase Authentication only)
const firebaseConfig = {
  apiKey: 'AIzaSyBrfvCEzYsJ6J9f1eNsH0E9mlQmjoWqngM',
  authDomain: 'civic-tracker-225f0.firebaseapp.com',
  projectId: 'civic-tracker-225f0',
  storageBucket: 'civic-tracker-225f0.firebasestorage.app',
  messagingSenderId: '87363632167',
  appId: '1:87363632167:web:62ababa88067a8e6682202',
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
auth.languageCode = 'en';

export const AUTH_CONTINUE_URL = `https://${firebaseConfig.authDomain}`;
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

