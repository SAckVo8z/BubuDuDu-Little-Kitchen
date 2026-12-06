"""Apply the canonical Little Kitchen identity palette to all chef SVG poses."""
import re
from pathlib import Path
root=Path(__file__).resolve().parents[2]/'public'/'art'
styles={
 'bubu':({'d5a284':'fffefd','c18d73':'ead9ce','cf9a7c':'4b2e27','8c5541':'88594d','f5c779':'f6ada0'},'e89798','aa5862','f4b0a8'),
 'dudu':({'fffefd':'d5a384','ead9ce':'c6977b','4d2d24':'a26c50','f6ada0':'f5c47a'},'a4b88a','788d5e','b8c8a0')
}
for who,(palette,cloth,binding,pocket) in styles.items():
 for f in sorted(root.glob(who+'-*.svg')):
  source=f.read_text()
  # Translate only the established legacy fur colors; tools, food and eyes are untouched.
  s=re.sub(r'#([\da-fA-F]{6})',lambda m:'#'+palette.get(m[1].lower(),m[1]),source) if 'class="chef-apron"' not in source else source
  if 'class="chef-apron"' not in s:
   apron=(f'<g class="chef-apron" stroke="#{binding}" stroke-width="1.2">'
    f'<path d="M33 79Q48 83 63 79l1.1 8.2q-16.1 5.5-32.2 0Z" fill="#{cloth}"/>'
    f'<path d="M48 85q-8.7-3.3-8 1.2 1.2 2.9 8-.6q8.7-3.9 8 .2-.8 3.1-8 0m0 0-3 5m3-5 3 5" fill="none"/></g>'
    if '-back.' in f.name else
    f'<g class="chef-apron" stroke="#{binding}" stroke-width="1.2">'
    f'<path d="M40 73q8 2.2 16 0l1.7 6.4 5 5.6 1.6 8.1q-4.5 4.2-16.3 4.2t-16.3-4.2l1.6-8.1 5-5.6Z" fill="#{cloth}"/>'
    f'<path d="M41.7 85.5h12.6l-1 5.8q-5.3 3.2-10.6 0Z" fill="#{pocket}"/></g>')
   s,n=re.subn(r'(<g class="upper"><path[^>]*/>)',lambda m:m[0]+apron,s,count=1)
   if n!=1:raise RuntimeError(f'Missing torso in {f.name}')
  if who=='bubu':
   for old,new in {'5a9495':cloth,'3b7279':binding,'80b5ab':pocket,'795248':palette['cf9a7c'],'b78170':palette['8c5541']}.items():
    s=s.replace('#'+old,'#'+new)
  if s!=source:
   t=f.with_suffix('.tmp');t.write_text(s);t.replace(f)
