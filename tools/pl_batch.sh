#!/bin/bash
# runs jobs from a file "last|creature|name|frames|action", 4 at a time
while IFS='|' read -r last c n f a; do
  echo "$last|$c|$n|$f|$a"
done < "$1" | xargs -P4 -I{} bash -c 'IFS="|" read -r last c n f a <<< "{}"; if [ "$last" = 1 ]; then export LAST=1; fi; python tools/pl_gen.py "$c" "$n" "$f" "$a"' 
