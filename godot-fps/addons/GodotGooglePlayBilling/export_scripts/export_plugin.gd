@tool
extends EditorPlugin

var export_plugin : BillingPluginExportPlugin

func _enter_tree():
    export_plugin = BillingPluginExportPlugin.new()
    add_export_plugin(export_plugin)

func _exit_tree():
    remove_export_plugin(export_plugin)
    export_plugin = null

class BillingPluginExportPlugin extends EditorExportPlugin:
    var _plugin_name = "GodotGooglePlayBilling"

    func _supports_platform(platform):
        return platform is EditorExportPlatformAndroid

    func _get_android_libraries(platform, debug):
        if OS.get_environment("BLACK_TIDE_GOOGLE_PLAY_BILLING") != "1":
            return PackedStringArray()
        if debug:
            return PackedStringArray([_plugin_name + "/bin/debug/" + _plugin_name + "-debug.aar"])
        return PackedStringArray([_plugin_name + "/bin/release/" + _plugin_name + "-release.aar"])

    func _get_android_dependencies(platform, debug):
        if OS.get_environment("BLACK_TIDE_GOOGLE_PLAY_BILLING") != "1":
            return PackedStringArray()
        return PackedStringArray(["com.android.billingclient:billing-ktx:9.1.0"])

    func _get_name():
        return _plugin_name
