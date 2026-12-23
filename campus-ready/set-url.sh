#!/bin/sh
# Usage: sh set-url.sh https://www.dreamdaa.com/campus-ready/
# Points the WhatsApp/LinkedIn preview tags at the new address. Run once, from this folder. Safe to run again.
set -e
cd "$(dirname "$0")"
case "$1" in
  https://*) ;;
  *) echo "Give the full new address, starting with https:// (for example https://www.dreamdaa.com/campus-ready/)"; exit 1 ;;
esac
if printf '%s' "$1" | grep -q '[^A-Za-z0-9._~:/-]'; then echo "The address has unusual characters (spaces, ?, #, &). Use a plain address."; exit 1; fi
NEW=$(printf '%s' "$1" | sed 's#/*$#/#')
OLD=$(grep -o 'property="og:url" content="[^"]*"' index.html | sed 's/.*content="//; s/"$//')
[ -z "$OLD" ] && { echo "Could not find the current address in index.html"; exit 1; }
sed "s#$OLD#$NEW#g" index.html > index.html.tmp && mv index.html.tmp index.html
grep -o 'content="https://[^"]*"' index.html
