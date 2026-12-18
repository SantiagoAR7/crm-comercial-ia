'use server';
import { redirect } from 'next/navigation';
import { logoutPortal } from '../portal/actions';
export async function login(_form:FormData){ redirect('/'); }
export async function logoutService(){ return logoutPortal(); }
export async function logout(){ return logoutPortal(); }
