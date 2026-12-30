Unicode true
!include MUI2.nsh
!include x64.nsh
!include WinVer.nsh
!define N "SteMPeeCee"
!define K "Software\Microsoft\Windows\CurrentVersion\Uninstall\SteMPeeCee"
Name "${N}"
OutFile "dist\SteMPeeCee-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\SteMPeeCee"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 64
ManifestDPIAware true
VIProductVersion "1.0.0.0"
VIAddVersionKey "ProductName" "${N}"
VIAddVersionKey "FileDescription" "${N} Setup"
VIAddVersionKey "FileVersion" "1.0.0"
VIAddVersionKey "LegalCopyright" "${N}"
!define MUI_ICON "build\icon.ico"
!define MUI_UNICON "build\icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\SteMPeeCee.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Open SteMPeeCee"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
Function .onInit
  ${IfNot} ${RunningX64}
  ${OrIfNot} ${AtLeastWin10}
    MessageBox MB_ICONSTOP "SteMPeeCee needs 64-bit Windows 10 or 11."
    Abort
  ${EndIf}
FunctionEnd
!macro STOPAPP
  nsExec::Exec 'taskkill /IM SteMPeeCee.exe'
  Pop $0
  ${If} $0 == 0
    Sleep 2500
    nsExec::Exec 'taskkill /F /IM SteMPeeCee.exe'
    Pop $0
    Sleep 500
  ${EndIf}
!macroend
Section
  !insertmacro STOPAPP
  RMDir /r "$LOCALAPPDATA\Programs\SteMPeeCee"
  SetOutPath "$INSTDIR"
  File /r "dist\win-unpacked\*"
  WriteUninstaller "$INSTDIR\Uninstall SteMPeeCee.exe"
  CreateShortCut "$DESKTOP\SteMPeeCee.lnk" "$INSTDIR\SteMPeeCee.exe"
  CreateShortCut "$SMPROGRAMS\SteMPeeCee.lnk" "$INSTDIR\SteMPeeCee.exe"
  WriteRegStr HKCU "${K}" "DisplayName" "${N}"
  WriteRegStr HKCU "${K}" "DisplayVersion" "1.0.0"
  WriteRegStr HKCU "${K}" "DisplayIcon" "$INSTDIR\SteMPeeCee.exe"
  WriteRegStr HKCU "${K}" "Publisher" "${N}"
  WriteRegStr HKCU "${K}" "UninstallString" '"$INSTDIR\Uninstall SteMPeeCee.exe"'
  WriteRegDWORD HKCU "${K}" "NoModify" 1
  WriteRegDWORD HKCU "${K}" "NoRepair" 1
  WriteRegDWORD HKCU "${K}" "EstimatedSize" 318000
SectionEnd
Section "Uninstall"
  !insertmacro STOPAPP
  ; projekterne i AppData bliver liggende med vilje
  RMDir /r "$LOCALAPPDATA\Programs\SteMPeeCee"
  Delete "$DESKTOP\SteMPeeCee.lnk"
  Delete "$SMPROGRAMS\SteMPeeCee.lnk"
  DeleteRegKey HKCU "${K}"
SectionEnd
