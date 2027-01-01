# Cuts the sign fonts down to the letters used in js/signs.js. Needs: pip install fonttools brotli, and the npm packages
# @expo-google-fonts/<name> unpacked under one folder. Use: python3 tools/sign-fonts.py <that folder>
import glob, json, os, subprocess, sys
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
js = "import('./js/signs.js').then(m=>{const o={};for(const k in m.FONTS)o[k]=[m.FONTS[k],m.lettersOf(k)];console.log(JSON.stringify(o))})"
hook = "data:text/javascript," + "import{register}from'node:module';register('data:text/javascript,'%2BencodeURIComponent(`export async function resolve(s,c,n){return s==='three'?{url:'file://" + os.path.abspath(root) + "/vendor/three.module.js',shortCircuit:true}:n(s,c)}`))"
used = json.loads(subprocess.check_output(['node', '--import', hook, '-e', js], cwd=root))
heavy = {'Playfair Display': '700Bold', 'Josefin Sans': '600SemiBold', 'Fredoka': '600SemiBold', 'Noto Serif TC': '900Black', 'Noto Sans TC': '900Black'}
for k, (name, text) in used.items():
    f = name.replace(' ', '')
    hit = glob.glob(f'{sys.argv[1]}/**/{f}_{heavy.get(name, "400Regular")}.ttf', recursive=True)
    if not hit: print('missing', name); continue
    out = os.path.join(root, 'assets/fonts', f + '.woff2')
    subprocess.check_call([sys.executable, '-m', 'fontTools.subset', hit[0], '--text=' + text + ' ', '--flavor=woff2', '--layout-features=*', '--output-file=' + out])
    from fontTools.ttLib import TTFont
    cm = TTFont(hit[0]).getBestCmap(); print(f, os.path.getsize(out), 'not in font: ' + ''.join(c for c in text if ord(c) not in cm))
