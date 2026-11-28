param([switch]$Off)
# Keeps the two demo Chrome app windows ("... - UNIFY") always on top during the recording, then restores them.
Add-Type @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class DemoWin {
  delegate bool EnumProc(IntPtr h, IntPtr p);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr p);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
  public static List<string> Apply(bool top) {
    var done = new List<string>();
    EnumWindows((h, p) => {
      if (!IsWindowVisible(h)) return true;
      var t = new StringBuilder(512); GetWindowText(h, t, 512);
      var c = new StringBuilder(256); GetClassName(h, c, 256);
      string title = t.ToString();
      if (c.ToString() == "Chrome_WidgetWin_1" && title == "__UNIFY_DEMO_WINDOW__") {
        SetWindowPos(h, top ? new IntPtr(-1) : new IntPtr(-2), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010);
        done.Add(title);
      }
      return true;
    }, IntPtr.Zero);
    return done;
  }
}
"@
$r = [DemoWin]::Apply(-not $Off)
"{0}: {1} window(s)" -f ($(if ($Off) { "normal" } else { "topmost" })), $r.Count
