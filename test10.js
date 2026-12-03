const fs = require('fs');
const content = fs.readFileSync('/tmp/migration-tests/valid_migration.php', 'utf-8');

function extractMethodBody(content, methodName) {
    const methodPattern = new RegExp(`public\\s+function\\s+${methodName}\\s*\\(\\s*\\)\\s*\\{`);
    const match = methodPattern.exec(content);
    if (!match) return null;
    
    let braceCount = 1;
    let pos = match.index + match[0].length;
    
    while (pos < content.length && braceCount > 0) {
        if (content[pos] === '{') braceCount++;
        else if (content[pos] === '}') braceCount--;
        pos++;
    }
    
    return content.substring(match.index + match[0].length, pos - 1);
}

const downBody = extractMethodBody(content, 'down');

// Exact regex from the compiled code
const r1 = /->dropIfExists\(['"](.+?)['"]/g;
console.log('Regex source:', r1.source);
console.log('Input:', JSON.stringify(downBody));

const matches = [...downBody.matchAll(r1)];
console.log('Matches:', matches.length);

// Try different variants
const r2 = new RegExp("->dropIfExists\\(['\"](.+?)['\"]", 'g');
console.log('\nWith string constructor:', [...downBody.matchAll(r2)]);

// Try simpler - without character class escaping issues
const r3 = new RegExp("->dropIfExists\\('(.+?)\\'\\)", 'g');
console.log("Just single quotes:", [...downBody.matchAll(r3)]);

// Let's see what happens with the actual pattern
const r4 = /->dropIfExists\(.’(.+?).’/g;
console.log("Dot any:", [...downBody.matchAll(r4)]);