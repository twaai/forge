#ifndef AppVersion
  #define AppVersion "3.3.0"
#endif
#define AppMajorMinor "3.3"

#define AppName "Forge"
#define AppExeName "Forge-" + AppMajorMinor + "-windows-x64.exe"

[Setup]
AppId={{4E8C040C-7148-4E81-8A84-FF7A778EA30A}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher=Forge
AppPublisherURL=https://github.com/twaai/forge
AppSupportURL=https://github.com/twaai/forge/issues
DefaultDirName={localappdata}\Programs\Forge
DefaultGroupName=Forge
UninstallDisplayName=Forge
UninstallDisplayIcon={app}\{#AppExeName}
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequired=lowest
DisableProgramGroupPage=yes
WizardStyle=modern
CloseApplications=yes
RestartApplications=no
SetupIconFile=..\..\forge.ico
OutputDir=..\..\release
OutputBaseFilename=Forge-3.3-windows-x64-setup
Compression=lzma2
SolidCompression=yes
VersionInfoVersion={#AppVersion}.0
VersionInfoCompany=Forge
VersionInfoDescription=Forge Setup
ShowLanguageDialog=no

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[CustomMessages]
english.LaunchProgram=Launch Forge
english.CreateDesktopShortcut=Create a desktop shortcut
english.AdditionalShortcuts=Additional shortcuts:

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopShortcut}"; GroupDescription: "{cm:AdditionalShortcuts}"; Flags: unchecked

[Files]
Source: "..\..\release\{#AppExeName}"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\Forge"; Filename: "{app}\{#AppExeName}"; WorkingDir: "{app}"
Name: "{autodesktop}\Forge"; Filename: "{app}\{#AppExeName}"; WorkingDir: "{app}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#AppExeName}"; Description: "{cm:LaunchProgram}"; Flags: nowait postinstall skipifsilent
