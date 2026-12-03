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

// Regex from source code: /->dropIfExists\(['"](.+?)['"]/g
const r1 = /->dropIfExists\(['"](.+?)['"]/g;
console.log('Test 1:', '->dropIfExists(\'users\')'.match(r1));

// Maybe the issue is with escaping in the compiled code
const r2 = /->dropIfExists\(['"](.+?)['"]/;
const input = "\n        Schema::dropIfExists('users');\n    ";
console.log('Test 2:', input.match(r2));

// Try without the greedy flag
const r3 = /->dropIfExists\('([^']+)'\)/;
console.log('Test 3 (simple):', input.match(r3));

// Show what the source code actually contains
const source = fs.readFileSync('./dist/parsers/migration-parsers.js', 'utf-8');
const lines = source.split('\n');
const dropLine = lines.find(l => l.includes('dropIfExists'));
console.log('\nCompiled code line:', dropLine);