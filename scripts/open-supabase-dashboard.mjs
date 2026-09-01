#!/usr/bin/env node

import { execFile } from 'node:child_process'

const url = process.env.SUPABASE_URL?.trim()

if (!url) {
  console.error('SUPABASE_URL is not set.')
  process.exit(1)
}

const match = /^https:\/\/([^.]+)\.supabase\.co/.exec(url)
if (!match?.[1]) {
  console.error('Could not parse project ref from SUPABASE_URL:', url)
  process.exit(1)
}

const dashboardUrl = `https://supabase.com/dashboard/project/${match[1]}`

const opener = process.platform === 'darwin'
  ? 'open'
  : process.platform === 'win32'
    ? 'start'
    : 'xdg-open'

execFile(opener, [dashboardUrl], (error) => {
  if (error) {
    console.log(dashboardUrl)
    process.exit(0)
  }
})
