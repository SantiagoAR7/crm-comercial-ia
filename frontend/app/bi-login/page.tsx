import { redirect } from 'next/navigation';

// Compatibility URL; authentication is owned exclusively by the corporate portal.
export default function LegacyLogin(){ redirect('/'); }
