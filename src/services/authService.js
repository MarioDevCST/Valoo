import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db } from "../lib/firebase.js";

async function ensurePersistence() {
  await setPersistence(auth, browserLocalPersistence);
}

export function observeAuthState(callback) {
  return onAuthStateChanged(auth, callback);
}

export async function registerWithEmail({
  displayName,
  email,
  password,
  profileData,
}) {
  await ensurePersistence();

  const credential = await createUserWithEmailAndPassword(
    auth,
    email,
    password,
  );

  if (displayName) {
    await updateProfile(credential.user, {
      displayName,
    });
  }

  await setDoc(
    doc(db, "users", credential.user.uid),
    {
      email,
      employee: displayName || profileData?.employee || "",
      role: profileData?.role || "",
      contract: profileData?.contract || "",
      company: profileData?.company || "",
      salaryBand: profileData?.salaryBand || "",
      location: profileData?.location || "",
      goals: Array.isArray(profileData?.goals) ? profileData.goals : [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );

  return credential.user;
}

export async function loginWithEmail({ email, password }) {
  await ensurePersistence();
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return credential.user;
}

export async function logoutUser() {
  await signOut(auth);
}
