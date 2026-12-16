' Lanza el servidor de subtitulos sin mostrar ninguna ventana.
' Lo usa la tarea programada que arranca al iniciar sesion.

Dim shell, fso, base
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
base = fso.GetParentFolderName(WScript.ScriptFullName)
shell.Run "cmd /c """ & base & "\servidor_log.cmd""", 0, False
