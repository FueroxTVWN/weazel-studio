# Assemble l'interface de Windows à partir du dossier site/ (la même que sur Mac), avec quelques adaptations.
import os, shutil
ICI = os.path.dirname(os.path.abspath(__file__)); W = os.path.join(ICI, 'app', 'web', '')
shutil.rmtree(W, ignore_errors=True); shutil.copytree(os.path.join(ICI, '..', 'site'), W); shutil.copy(os.path.join(ICI, 'local.js'), W)
def E(f,pairs):
    s=open(W+f,encoding='utf8').read()
    for a,b in pairs: assert s.count(a)==1,(f,s.count(a),a); s=s.replace(a,b)
    open(W+f,'w',encoding='utf8').write(s)
E('index.html',[('<script src="discord.js"></script>\n',''),('<meta charset="utf-8">','''<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self'; connect-src 'self' blob:; base-uri 'none'; form-action 'none'">'''),
 ('<style>\n@font-face{font-family:"Weazel Sans";font-weight:400','''<style>
/* Helvetica Neue n'existe pas sur Windows : TeX Gyre Heros, police libre au dessin très proche, prend sa place */
@font-face{font-family:"Helvetica Neue";font-weight:400;src:url(texgyreheros-regular.otf)}@font-face{font-family:"Helvetica Neue";font-weight:700;src:url(texgyreheros-bold.otf)}
@font-face{font-family:"Weazel Sans";font-weight:400'''),
 ('  <button id="b-install" hidden>','  <button id="b-ia">Réglages IA</button>\n  <button id="b-install" hidden>'),
 ('.v-annonce header>:is(#b-discord,#status','.v-annonce header>:is(#b-discord,#b-ia,#status'),
 ('<script src="mise-en-page.js">','<script src="local.js"></script>\n<script src="mise-en-page.js">')])
E('app.js',[("WHY[e.code] || 'Claude n","e.say || WHY[e.code] || 'Claude n")])
