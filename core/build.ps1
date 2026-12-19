# Builds the terminal version and the web server (Windows, MSYS2 UCRT64 g++).
#   .\build.ps1            builds airport.exe and server.exe
#   .\build.ps1 train      also regenerates the AI model (gendata + train.py), then rebuilds
$env:Path = "D:\msys64\ucrt64\bin;$env:Path"
Set-Location $PSScriptRoot
$flags = "-std=c++20", "-O2", "-pthread", "-Wall", "-Wextra", "-static"   # static: the exe needs no g++ DLLs on PATH

function Build($out, $srcs, $libs = @()) {
    g++ @flags @srcs -o $out @libs
    if ($LASTEXITCODE -ne 0) { throw "build of $out failed" }
    "built $out"
}

if ($args -contains "train") {
    foreach ($round in 1, 2) {              # round 2 also learns from the trained model's own play
        Build gendata.exe @("gendata.cpp", "kernel.cpp")
        .\gendata.exe
        python -I train.py
    }
}
Build airport.exe @("main.cpp", "shell.cpp", "kernel.cpp")
Build server.exe @("server.cpp", "shell.cpp", "kernel.cpp") @("-lws2_32", "-lmswsock")
