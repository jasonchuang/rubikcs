import CoreBluetooth
import WebKit

/// 替網頁連接 GoCube。這裡只管搜尋、連線和收送位元組，訊息的意思由網頁解讀。
/// iPhone 的網頁不能直接用藍牙，所以要由 App 代勞。
final class GoCubeLink: NSObject, WKScriptMessageHandler, CBCentralManagerDelegate, CBPeripheralDelegate {
    weak var webView: WKWebView?

    private static let service = CBUUID(string: "6E400001-B5A3-F393-E0A9-E50E24DCCA9E")
    private static let toCube = CBUUID(string: "6E400002-B5A3-F393-E0A9-E50E24DCCA9E")
    private static let fromCube = CBUUID(string: "6E400003-B5A3-F393-E0A9-E50E24DCCA9E")

    private var central: CBCentralManager?
    private var cube: CBPeripheral?
    private var writer: CBCharacteristic?
    private var timeout: Timer?
    private var active = false

    // MARK: 網頁 -> 方塊

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let body = message.body as? [String: Any] else { return }
        if let bytes = body["send"] as? [Int] { send(Data(bytes.map { UInt8(clamping: $0) })) }
        switch body["cmd"] as? String {
        case "connect": connect()
        case "disconnect": finish("user")
        default: break
        }
    }

    private func connect() {
        guard !active else { return }
        active = true
        // 第一次建立時，iOS 會詢問藍牙權限；之後等 centralManagerDidUpdateState 通知
        if let central { centralManagerDidUpdateState(central) } else { central = CBCentralManager(delegate: self, queue: .main) }
    }

    func disconnect() { finish("user") }

    private func send(_ data: Data) {
        guard let cube, let writer else { return }
        cube.writeValue(data, for: writer, type: writer.properties.contains(.write) ? .withResponse : .withoutResponse)
    }

    /// 結束這次連線並告訴網頁原因。重複呼叫只有第一次有效。
    private func finish(_ why: String) {
        guard active else { return }
        active = false
        timeout?.invalidate()
        if central?.state == .poweredOn {
            central?.stopScan()
            if let cube { central?.cancelPeripheralConnection(cube) }
        }
        cube = nil
        writer = nil
        tell("closed", why)
    }

    // MARK: 方塊 -> 網頁

    private func tell(_ type: String, _ value: Any = NSNull()) {
        webView?.callAsyncJavaScript("window.goCube?.(type, value)", arguments: ["type": type, "value": value],
                                     in: nil, in: .page, completionHandler: nil)
    }

    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        guard active else { return }
        switch central.state {
        case .poweredOn:
            guard cube == nil else { return }
            timeout = .scheduledTimer(withTimeInterval: 20, repeats: false) { [weak self] _ in self?.finish("none") }
            // 官方 App 還連著時，方塊不會再廣播，但可以直接接上
            if let known = central.retrieveConnectedPeripherals(withServices: [Self.service])
                .first(where: { Self.isCube($0.name ?? "") }) {
                open(known, central)
            } else {
                scan(central)
            }
        case .unauthorized:
            finish("denied")
        case .poweredOff, .unsupported:
            finish("off")
        default:
            break
        }
    }

    private static func isCube(_ name: String) -> Bool { name.hasPrefix("GoCube") || name.hasPrefix("Rubik") }

    private func scan(_ central: CBCentralManager) {
        // 不是每一顆都會在廣播裡帶服務編號，所以全部掃描，再用名稱認
        central.scanForPeripherals(withServices: nil)
    }

    private func open(_ peripheral: CBPeripheral, _ central: CBCentralManager, name: String? = nil) {
        cube = peripheral
        peripheral.delegate = self
        tell("name", name ?? peripheral.name ?? "")
        central.connect(peripheral)
    }

    func centralManager(_ central: CBCentralManager, didDiscover peripheral: CBPeripheral,
                        advertisementData: [String: Any], rssi: NSNumber) {
        guard active, cube == nil else { return }
        let name = advertisementData[CBAdvertisementDataLocalNameKey] as? String ?? peripheral.name ?? ""
        guard Self.isCube(name) else { return }
        central.stopScan()
        open(peripheral, central, name: name)
    }

    func centralManager(_ central: CBCentralManager, didConnect peripheral: CBPeripheral) {
        guard peripheral == cube else { return }
        peripheral.discoverServices([Self.service])
    }

    func centralManager(_ central: CBCentralManager, didFailToConnect peripheral: CBPeripheral, error: Error?) {
        if peripheral == cube { finish("") }
    }

    func centralManager(_ central: CBCentralManager, didDisconnectPeripheral peripheral: CBPeripheral, error: Error?) {
        if peripheral == cube { finish("lost") }
    }

    func peripheral(_ peripheral: CBPeripheral, didDiscoverServices error: Error?) {
        guard peripheral == cube else { return }
        guard let service = peripheral.services?.first(where: { $0.uuid == Self.service }) else { return finish("") }
        peripheral.discoverCharacteristics([Self.toCube, Self.fromCube], for: service)
    }

    func peripheral(_ peripheral: CBPeripheral, didDiscoverCharacteristicsFor service: CBService, error: Error?) {
        guard peripheral == cube else { return }
        let found = service.characteristics ?? []
        guard let reader = found.first(where: { $0.uuid == Self.fromCube }),
              let writer = found.first(where: { $0.uuid == Self.toCube }) else { return finish("") }
        self.writer = writer
        peripheral.setNotifyValue(true, for: reader)
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateNotificationStateFor characteristic: CBCharacteristic, error: Error?) {
        guard peripheral == cube else { return }
        guard error == nil, characteristic.isNotifying else { return finish("") }
        timeout?.invalidate()
        tell("connected")
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateValueFor characteristic: CBCharacteristic, error: Error?) {
        guard peripheral == cube, let data = characteristic.value else { return }
        tell("data", data.map { Int($0) })
    }
}
