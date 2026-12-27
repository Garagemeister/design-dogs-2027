#!/bin/bash
# Собрать сайт и выложить на хостинг Гитхаба (ветка gh-pages).
set -euo pipefail
cd "$(dirname "$0")"
python3 build.py https://garagemeister.github.io/design-dogs-2027
touch site/.nojekyll
export GIT_INDEX_FILE="$PWD/.git/pages-index"
rm -f "$GIT_INDEX_FILE"
git --work-tree=site add -A -f .
tree=$(git write-tree)
rm -f "$GIT_INDEX_FILE"
commit=$(git commit-tree "$tree" -m "Сборка сайта")
git push -f origin "$commit:refs/heads/gh-pages"
