using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace WallFlowLive {
  internal struct Particle {
    public float X, Y, Speed, Size, Phase;
    public Color Color;
  }

  internal sealed class DesktopMotionForm : Form {
    const int WM_SPAWN_WORKER = 0x052C;
    const int SMTO_NORMAL = 0;
    const int WS_EX_TOOLWINDOW = 0x00000080;
    const int WS_EX_NOACTIVATE = 0x08000000;
    readonly Bitmap image;
    readonly List<Particle> particles = new List<Particle>();
    readonly List<SolidBrush> particleBrushes = new List<SolidBrush>();
    readonly Timer timer = new Timer();
    readonly float camera, mist, light, spatial, micro;
    readonly string microMode, scene;
    readonly float quality;
    readonly SolidBrush warmBrush = new SolidBrush(Color.FromArgb(185, 255, 163, 76));
    readonly SolidBrush coolBrush = new SolidBrush(Color.FromArgb(135, 143, 218, 255));
    readonly SolidBrush frostBrush = new SolidBrush(Color.FromArgb(170, 235, 248, 255));
    readonly SolidBrush leafBrush = new SolidBrush(Color.FromArgb(145, 169, 228, 130));
    readonly Rectangle virtualScreen;
    readonly DateTime started = DateTime.UtcNow;
    PointF smoothPointer = new PointF(.5f, .5f);

    [DllImport("user32.dll", CharSet = CharSet.Auto)] static extern IntPtr FindWindow(string className, string windowName);
    [DllImport("user32.dll", CharSet = CharSet.Auto)] static extern IntPtr FindWindowEx(IntPtr parent, IntPtr childAfter, string className, string windowTitle);
    [DllImport("user32.dll")] static extern IntPtr SetParent(IntPtr child, IntPtr parent);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumWindowsProc callback, IntPtr data);
    [DllImport("user32.dll", SetLastError = true)] static extern bool GetCursorPos(out POINT point);
    [DllImport("user32.dll", CharSet = CharSet.Auto)] static extern IntPtr SendMessageTimeout(IntPtr window, uint message, IntPtr wParam, IntPtr lParam, uint flags, uint timeout, out IntPtr result);
    delegate bool EnumWindowsProc(IntPtr window, IntPtr data);
    [StructLayout(LayoutKind.Sequential)] struct POINT { public int X, Y; }

    protected override CreateParams CreateParams {
      get { var value = base.CreateParams; value.ExStyle |= WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE; return value; }
    }

    public DesktopMotionForm(string imagePath, float cameraValue, int particleCount, float mistValue, float lightValue, float spatialValue, float microValue, string mode, string sceneValue, string profile) {
      int maxSide = profile == "eco" ? 1920 : profile == "smooth" ? 3200 : 2560;
      quality = profile == "eco" ? .55f : profile == "smooth" ? 1f : .78f;
      using (var loaded = Image.FromFile(imagePath)) image = ResizeForProfile(loaded, maxSide);
      camera = Clamp(cameraValue / 100f); mist = Clamp(mistValue / 100f); light = Clamp(lightValue / 100f); spatial = Clamp(spatialValue / 100f); micro = Clamp(microValue / 100f); microMode = mode ?? "ambient"; scene = sceneValue ?? "atmosphere";
      virtualScreen = SystemInformation.VirtualScreen;
      FormBorderStyle = FormBorderStyle.None; ShowInTaskbar = false; StartPosition = FormStartPosition.Manual;
      Bounds = virtualScreen; DoubleBuffered = true; BackColor = Color.Black;
      BuildParticles((int)(Math.Max(0, Math.Min(90, particleCount)) * quality));
      int fps = profile == "eco" ? 24 : profile == "smooth" ? 45 : 36;
      timer.Interval = 1000 / fps;
      timer.Tick += delegate { Invalidate(); };
      Shown += delegate { AttachBehindDesktop(); timer.Start(); };
      FormClosed += delegate { timer.Stop(); image.Dispose(); foreach (SolidBrush brush in particleBrushes) brush.Dispose(); warmBrush.Dispose(); coolBrush.Dispose(); frostBrush.Dispose(); leafBrush.Dispose(); };
    }

    static float Clamp(float value) { return Math.Max(0f, Math.Min(1f, value)); }

    static Bitmap ResizeForProfile(Image loaded, int maxSide) {
      int largest = Math.Max(loaded.Width, loaded.Height); if (largest <= maxSide) return new Bitmap(loaded);
      float scale = maxSide / (float)largest;
      return new Bitmap(loaded, Math.Max(1, (int)(loaded.Width * scale)), Math.Max(1, (int)(loaded.Height * scale)));
    }

    void BuildParticles(int count) {
      Color[] palette = SamplePalette();
      for (int i = 0; i < count; i++) {
        Color color = palette[i % palette.Length];
        particles.Add(new Particle { X = (i * 37 % 100) / 100f, Y = (i * 53 % 100) / 100f, Speed = .018f + (i % 9) * .006f, Size = 1.4f + (i % 6) * .85f, Phase = i * .71f, Color = color });
        particleBrushes.Add(new SolidBrush(Color.FromArgb(165, color)));
      }
    }

    Color[] SamplePalette() {
      var found = new List<Color>();
      int stepX = Math.Max(1, image.Width / 14), stepY = Math.Max(1, image.Height / 14);
      for (int y = stepY / 2; y < image.Height && found.Count < 6; y += stepY) for (int x = stepX / 2; x < image.Width && found.Count < 6; x += stepX) {
        Color c = image.GetPixel(x, y); int max = Math.Max(c.R, Math.Max(c.G, c.B)), min = Math.Min(c.R, Math.Min(c.G, c.B));
        if (max > 60 && max - min > 25) found.Add(Color.FromArgb(210, c));
      }
      if (found.Count == 0) found.AddRange(new Color[] { Color.FromArgb(210, 150, 193, 245), Color.FromArgb(210, 112, 218, 206), Color.FromArgb(210, 247, 187, 111) });
      return found.ToArray();
    }

    void AttachBehindDesktop() {
      IntPtr progman = FindWindow("Progman", null), ignored;
      if (progman != IntPtr.Zero) SendMessageTimeout(progman, WM_SPAWN_WORKER, IntPtr.Zero, IntPtr.Zero, SMTO_NORMAL, 1000, out ignored);
      IntPtr worker = IntPtr.Zero;
      EnumWindows(delegate(IntPtr top, IntPtr data) {
        if (FindWindowEx(top, IntPtr.Zero, "SHELLDLL_DefView", null) != IntPtr.Zero) worker = FindWindowEx(IntPtr.Zero, top, "WorkerW", null);
        return worker == IntPtr.Zero;
      }, IntPtr.Zero);
      if (worker != IntPtr.Zero) SetParent(Handle, worker);
    }

    protected override void OnPaint(PaintEventArgs e) {
      base.OnPaint(e);
      Graphics g = e.Graphics; g.InterpolationMode = InterpolationMode.HighQualityBilinear; g.PixelOffsetMode = PixelOffsetMode.HighQuality; g.SmoothingMode = SmoothingMode.HighQuality;
      double seconds = (DateTime.UtcNow - started).TotalSeconds;
      POINT cursor; GetCursorPos(out cursor);
      float targetX = Clamp((cursor.X - virtualScreen.Left) / (float)Math.Max(1, virtualScreen.Width));
      float targetY = Clamp((cursor.Y - virtualScreen.Top) / (float)Math.Max(1, virtualScreen.Height));
      smoothPointer = new PointF(smoothPointer.X + (targetX - smoothPointer.X) * .075f, smoothPointer.Y + (targetY - smoothPointer.Y) * .075f);
      RectangleF baseRect = DrawBase(g, (float)seconds);
      DrawMicroMotion(g, baseRect, (float)seconds);
      DrawScene(g, (float)seconds);
      DrawMist(g, (float)seconds);
      DrawSpatial(g, (float)seconds);
      DrawParticles(g, (float)seconds);
      DrawSweep(g, (float)seconds);
    }

    RectangleF DrawBase(Graphics g, float time) {
      float width = ClientSize.Width, height = ClientSize.Height;
      float fit = Math.Max(width / image.Width, height / image.Height);
      float pulse = (float)Math.Sin(time * .52f) * camera * .025f;
      float scale = fit * (1.07f + camera * .10f + pulse);
      float w = image.Width * scale, h = image.Height * scale;
      float driftX = (float)Math.Sin(time * .38f) * width * camera * .032f + (smoothPointer.X - .5f) * width * spatial * .07f;
      float driftY = (float)Math.Cos(time * .31f) * height * camera * .022f + (smoothPointer.Y - .5f) * height * spatial * .05f;
      RectangleF result = new RectangleF((width - w) / 2f - driftX, (height - h) / 2f - driftY, w, h);
      g.DrawImage(image, result);
      return result;
    }

    void DrawMicroMotion(Graphics g, RectangleF source, float time) {
      if (micro <= .01f) return;
      int bands = microMode == "hair" ? 10 : microMode == "fabric" ? 12 : 8;
      float start = microMode == "breeze" ? .42f : microMode == "hair" ? .10f : .24f;
      float height = source.Height * (1f - start) / bands;
      float amplitude = (microMode == "fabric" ? 8f : microMode == "hair" ? 5f : 6f) * micro;
      using (var attributes = new System.Drawing.Imaging.ImageAttributes()) {
        var matrix = new System.Drawing.Imaging.ColorMatrix(); matrix.Matrix33 = .12f + micro * .18f; attributes.SetColorMatrix(matrix);
        for (int i = 0; i < bands; i++) {
          float y = source.Y + source.Height * start + i * height;
          float phase = time * (microMode == "hair" ? 1.45f : .95f) + i * .74f;
          float xShift = (float)Math.Sin(phase) * amplitude * (1f + i / (float)bands);
          float yShift = microMode == "fabric" ? (float)Math.Cos(phase * .8f) * amplitude * .22f : 0f;
          GraphicsState state = g.Save(); g.SetClip(new RectangleF(source.X, y, source.Width, height + 1));
          g.DrawImage(image, Rectangle.Round(new RectangleF(source.X + xShift, source.Y + yShift, source.Width, source.Height)), 0, 0, image.Width, image.Height, GraphicsUnit.Pixel, attributes);
          g.Restore(state);
        }
      }
    }

    void DrawScene(Graphics g, float time) {
      if (scene == "off") return;
      float width = ClientSize.Width, height = ClientSize.Height;
      int count = Math.Min(particles.Count, scene == "atmosphere" ? 18 : 30);
      if (scene == "water") {
        for (int i = 0; i < 8 * quality; i++) { float y = height * (.25f + i * .075f) + (float)Math.Sin(time * 1.3f + i) * 8f; float x = ((time * 44f + i * 143f) % (width + 180f)) - 90f; g.FillRectangle(coolBrush, x, y, width * .16f, 1.5f + i % 2); }
        return;
      }
      if (scene == "portrait") { DrawGlow(g, width * (.48f + (float)Math.Sin(time * .45f) * .03f), height * .42f, width * .30f, Color.FromArgb((int)(24 * quality), 255, 218, 180)); return; }
      if (scene == "neon") { DrawGlow(g, width * (.18f + (float)Math.Sin(time * .33f) * .08f), height * .5f, width * .22f, Color.FromArgb((int)(38 * quality), 120, 135, 255)); DrawGlow(g, width * .82f, height * (.52f + (float)Math.Cos(time * .27f) * .10f), width * .18f, Color.FromArgb((int)(28 * quality), 255, 80, 205)); return; }
      for (int i = 0; i < count; i++) {
        Particle p = particles[i]; float x = (p.X + (float)Math.Sin(time * .7f + p.Phase) * .025f) * width;
        if (scene == "snow") { float y = ((p.Y + time * p.Speed * .78f) % 1f) * height; float r = 1.3f + p.Size * .45f; g.FillEllipse(frostBrush, x - r, y - r, r * 2, r * 2); }
        else if (scene == "embers") { float y = ((p.Y - time * p.Speed * 1.7f + 3f) % 1f) * height; float r = 1f + p.Size * .5f; g.FillEllipse(warmBrush, x - r, y - r, r * 2, r * 2); }
        else if (scene == "nature") { float y = height * (.52f + p.Y * .48f); float sway = (float)Math.Sin(time * .9f + p.Phase) * (4f + p.Size); g.FillEllipse(leafBrush, x + sway - p.Size * 1.8f, y - p.Size, p.Size * 3.6f, p.Size * 1.8f); }
        else { float y = ((p.Y - time * p.Speed * .35f + 2f) % 1f) * height; float r = p.Size * .55f; g.FillEllipse(coolBrush, x - r, y - r, r * 2, r * 2); }
      }
    }

    void DrawMist(Graphics g, float time) {
      if (mist <= 0.01f) return;
      float width = ClientSize.Width, height = ClientSize.Height;
      DrawGlow(g, width * (.22f + (float)Math.Sin(time * .09f) * .17f), height * .84f, width * .52f, Color.FromArgb((int)(58 * mist), 190, 212, 245));
      DrawGlow(g, width * (.77f + (float)Math.Cos(time * .07f) * .12f), height * .69f, width * .42f, Color.FromArgb((int)(36 * mist), 240, 220, 205));
    }

    void DrawSpatial(Graphics g, float time) {
      if (spatial <= 0.01f) return;
      float width = ClientSize.Width, height = ClientSize.Height;
      for (int i = 0; i < 5; i++) {
        float depth = .25f + (i % 4) * .18f, x = ((i * 29 % 100) / 100f + (float)Math.Sin(time * .24f + i) * .03f + (smoothPointer.X - .5f) * depth * .12f) * width;
        float y = ((i * 47 % 100) / 100f + (float)Math.Cos(time * .19f + i) * .025f + (smoothPointer.Y - .5f) * depth * .08f) * height;
        using (var brush = new SolidBrush(Color.FromArgb((int)(26 * spatial * depth), 180, 215, 255))) g.FillEllipse(brush, x - width * .018f, y - width * .018f, width * .036f, width * .036f);
      }
    }

    void DrawParticles(Graphics g, float time) {
      for (int i = 0; i < particles.Count; i++) {
        Particle p = particles[i];
        float x = (p.X + (float)Math.Sin(time * .65f + p.Phase) * .018f + (smoothPointer.X - .5f) * spatial * .025f) * ClientSize.Width;
        float y = ((p.Y - time * p.Speed + 10f) % 1f) * ClientSize.Height;
        float radius = p.Size * (1f + camera * .65f);
        g.FillEllipse(particleBrushes[i], x - radius, y - radius, radius * 2f, radius * 2f);
      }
    }

    void DrawSweep(Graphics g, float time) {
      if (light <= .01f) return;
      float x = ((time * .09f) % 1.4f - .2f) * ClientSize.Width;
      using (var brush = new LinearGradientBrush(new PointF(x - ClientSize.Width * .18f, 0), new PointF(x + ClientSize.Width * .18f, 0), Color.Transparent, Color.Transparent)) {
        var blend = new ColorBlend(3); blend.Colors = new [] { Color.Transparent, Color.FromArgb((int)(42 * light), Color.White), Color.Transparent }; blend.Positions = new [] { 0f, .5f, 1f }; brush.InterpolationColors = blend;
        g.FillRectangle(brush, ClientRectangle);
      }
    }

    static void DrawGlow(Graphics g, float x, float y, float radius, Color color) {
      using (var path = new GraphicsPath()) { path.AddEllipse(x - radius, y - radius, radius * 2, radius * 2); using (var brush = new PathGradientBrush(path)) { brush.CenterColor = color; brush.SurroundColors = new [] { Color.Transparent }; g.FillPath(brush, path); } }
    }
  }

  internal static class Program {
    static float Number(string[] args, string name, float fallback) { for (int i = 0; i + 1 < args.Length; i++) if (args[i].Equals(name, StringComparison.OrdinalIgnoreCase)) { float value; if (float.TryParse(args[i + 1], out value)) return value; } return fallback; }
    static string Text(string[] args, string name) { for (int i = 0; i + 1 < args.Length; i++) if (args[i].Equals(name, StringComparison.OrdinalIgnoreCase)) return args[i + 1]; return null; }
    [STAThread] static void Main(string[] args) {
      string image = Text(args, "--image"); if (String.IsNullOrEmpty(image) || !File.Exists(image)) return;
      Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
      Application.Run(new DesktopMotionForm(image, Number(args, "--camera", 55), (int)Number(args, "--particles", 60), Number(args, "--mist", 38), Number(args, "--light", 28), Number(args, "--spatial", 48), Number(args, "--micro", 30), Text(args, "--micro-mode"), Text(args, "--scene"), Text(args, "--profile")));
    }
  }
}
