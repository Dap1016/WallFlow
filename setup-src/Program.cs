using System;
using System.IO;
using System.Reflection;
using System.Text;
using System.Windows.Forms;
using Microsoft.Win32;

internal static class Program
{
    private static readonly string[] Files = { "wallflow-bridge.cmd", "wallflow-bridge.ps1", "WallFlowLive.exe" };
    [STAThread]
    private static void Main()
    {
        try
        {
            var destination = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "WallFlowBridge");
            Directory.CreateDirectory(destination);
            var assembly = Assembly.GetExecutingAssembly();
            foreach (var file in Files)
            {
                using (var input = assembly.GetManifestResourceStream("WallFlowSetup." + file))
                using (var output = File.Create(Path.Combine(destination, file == "WallFlowLive.exe" ? "WallFlowLive-v3.exe" : file)))
                {
                    if (input == null) throw new InvalidOperationException("Installer resource is missing: " + file);
                    input.CopyTo(output);
                }
            }
            var manifestPath = Path.Combine(destination, "native-host.json");
            var manifest = "{\r\n  \"name\": \"com.wallflow.bridge\",\r\n  \"description\": \"WallFlow on-demand wallpaper bridge\",\r\n  \"path\": \"" + Path.Combine(destination, "wallflow-bridge.cmd").Replace("\\", "\\\\") + "\",\r\n  \"type\": \"stdio\",\r\n  \"allowed_origins\": [\"chrome-extension://mpfjecaapmjpdmgcicodpbpbgefkfjne/\"]\r\n}";
            File.WriteAllText(manifestPath, manifest, Encoding.ASCII);
            using (var key = Registry.CurrentUser.CreateSubKey("Software\\Google\\Chrome\\NativeMessagingHosts\\com.wallflow.bridge")) key.SetValue(null, manifestPath);
            MessageBox.Show("WallFlow Bridge 已部署完成。请返回插件并点击“重新检测”。", "WallFlow", MessageBoxButtons.OK, MessageBoxIcon.Information);
        }
        catch (Exception error)
        {
            MessageBox.Show("部署失败：" + error.Message, "WallFlow", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}
