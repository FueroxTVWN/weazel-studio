Unicode true
!include MUI2.nsh
!include LogicLib.nsh
!include FileFunc.nsh
Name "Weazel Studio"
OutFile "out\Weazel-Studio-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\Weazel Studio"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 64
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define UN "Software\Microsoft\Windows\CurrentVersion\Uninstall\WeazelStudio"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Weazel Studio"
VIAddVersionKey "FileDescription" "Installation de Weazel Studio"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" ""
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Weazel Studio.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "French"
Section
  ; ferme une ancienne version ouverte avant de la remplacer
  nsExec::Exec 'taskkill /IM "Weazel Studio.exe"'
  Pop $0
  ; attend que l'app soit vraiment fermee (20 s au plus) avant de remplacer ses fichiers
  ${For} $1 1 40
    ${IfNot} ${FileExists} "$INSTDIR\Weazel Studio.exe"
      ${Break}
    ${EndIf}
    ClearErrors
    FileOpen $2 "$INSTDIR\Weazel Studio.exe" a
    ${IfNot} ${Errors}
      FileClose $2
      ${Break}
    ${EndIf}
    ${If} $1 == 20
      nsExec::Exec 'taskkill /F /IM "Weazel Studio.exe"'
      Pop $0
    ${EndIf}
    Sleep 500
  ${Next}
  SetOutPath "$INSTDIR"
  RMDir /r "$INSTDIR\resources"
  File /r "out\app\*.*"
  WriteUninstaller "$INSTDIR\Desinstaller.exe"
  CreateShortcut "$DESKTOP\Weazel Studio.lnk" "$INSTDIR\Weazel Studio.exe"
  CreateShortcut "$SMPROGRAMS\Weazel Studio.lnk" "$INSTDIR\Weazel Studio.exe"
  WriteRegStr HKCU "${UN}" "DisplayName" "Weazel Studio"
  WriteRegStr HKCU "${UN}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UN}" "DisplayIcon" "$INSTDIR\Weazel Studio.exe"
  WriteRegStr HKCU "${UN}" "UninstallString" '"$INSTDIR\Desinstaller.exe"'
  WriteRegDWORD HKCU "${UN}" "NoModify" 1
  WriteRegDWORD HKCU "${UN}" "NoRepair" 1
  ; mise a jour automatique : rouvre l'app
  ${GetParameters} $3
  ClearErrors
  ${GetOptions} $3 "/RELANCE" $4
  ${IfNot} ${Errors}
    Exec '"$INSTDIR\Weazel Studio.exe"'
  ${EndIf}
SectionEnd
Section "Uninstall"
  ; les articles restent dans %APPDATA%\Weazel Studio
  Delete "$DESKTOP\Weazel Studio.lnk"
  Delete "$SMPROGRAMS\Weazel Studio.lnk"
  SetOutPath "$TEMP"
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  Delete "$INSTDIR\*.*"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${UN}"
SectionEnd
