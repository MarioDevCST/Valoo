import { initializeApp } from 'firebase/app'
import { getAnalytics, isSupported } from 'firebase/analytics'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: 'AIzaSyBzm9OoDBhPne1lfmUNB17hJVcJrW8bqRw',
  authDomain: 'valoo-e84d0.firebaseapp.com',
  projectId: 'valoo-e84d0',
  storageBucket: 'valoo-e84d0.firebasestorage.app',
  messagingSenderId: '348739127803',
  appId: '1:348739127803:web:ebed831e1d4bff1a57635e',
  measurementId: 'G-GWNN6DB97W',
}

const app = initializeApp(firebaseConfig)
const auth = getAuth(app)
const db = getFirestore(app)

let analytics = null

if (typeof window !== 'undefined') {
  isSupported()
    .then((supported) => {
      if (supported) {
        analytics = getAnalytics(app)
      }
    })
    .catch(() => {
      analytics = null
    })
}

export { app, analytics, auth, db }
