fn main() {
    // Windows: the downloaded drover.exe shows the Drover icon.
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows") {
        embed_resource::compile("drover.rc", embed_resource::NONE).manifest_optional().unwrap();
    }
}
