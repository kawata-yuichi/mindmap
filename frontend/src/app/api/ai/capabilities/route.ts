import { NextResponse } from 'next/server';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

// サーバに `claude` CLI があるか（=ローカル版か）を返す。Vercel では存在せず false。
export async function GET() {
  let claudeAvailable = false;
  try {
    await execFileAsync('claude', ['--version'], { timeout: 5000 });
    claudeAvailable = true;
  } catch {
    claudeAvailable = false;
  }
  return NextResponse.json({ claudeAvailable });
}
